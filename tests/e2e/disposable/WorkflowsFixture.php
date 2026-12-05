<?php

use App\Models\Company;
use App\Models\Networks;
use App\Models\Packages;
use App\Models\Reseller;
use App\Models\Role;
use App\Models\Staff;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\MikroTik\MikroTikService;
use App\Services\PlatformSupport\PlatformSupportPermissions;
use App\Tenant\Facades\Landlord;
use Illuminate\Container\Container;
use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Database\DatabaseManager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Permission;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Tests\TestCase;

require_once getenv('WF_E2E_BACKEND').'/tests/Feature/Support/SubscriptionTestHelpers.php';

uses(TestCase::class, RefreshDatabase::class);

// নিজস্ব SQLite, নকল রাউটার ও নোটিফিকেশন ছাড়া পরিবর্তনযোগ্য ব্রাউজার ফিক্সচার চালু করি না।
it('serves disposable client and support workflows with fake integrations', function () {
    $password = getenv('WF_E2E_PASSWORD');
    $storage = getenv('WF_E2E_STORAGE');
    if (getenv('WF_E2E_DISPOSABLE') !== '1' || ! is_string($password) || strlen($password) < 24
        || ! is_string($storage) || ! is_dir($storage)) {
        throw new RuntimeException('Start this fixture through the disposable workflow runner.');
    }
    expect(config('database.default'))->toBe('sqlite');
    expect(config('database.connections.sqlite.database'))->toBe(':memory:');
    $this->app->useStoragePath($storage);
    Queue::fake();
    Notification::fake();
    Http::fake();
    Storage::persistentFake('local');

    Company::factory()->create(['name' => 'Workflow Platform', 'domain' => 'app.isp.test']);
    $grants = array_values(array_filter(array_map(fn ($route) => $route->getName(), app('router')->getRoutes()->getRoutes()),
        fn ($name) => is_string($name) && preg_match('/^(clients\.|archived-clients\.|dropdown\.|network\.packages|staff\.pagination)/', $name)));
    $roleGrants = getenv('WF_E2E_WORKFLOW') === 'resellers'
        ? ['resellers.access', 'users.show', 'impersonate.start', 'impersonate.status'] : [];
    $grants = array_values(array_unique([...$grants, ...PlatformSupportPermissions::requester(), 'tickets.access', ...$roleGrants]));
    $plan = SubscriptionPlan::create(['name' => 'Disposable workflow plan', 'price' => 0, 'billing_interval' => 'month', 'is_active' => true]);
    grantPlanPermissions($plan, $grants);
    $clientFixture = [];
    $resellerFixture = [];
    foreach (['cp', 'mk'] as $tenant) {
        $company = Company::factory()->create(['name' => 'Workflow '.strtoupper($tenant), 'domain' => $tenant.'.isp.test']);
        subscriptionAssign($company, $plan, 'active');
        Landlord::addTenant('company_id', $company->id);
        setPermissionsTeamId($company->id);
        $user = User::factory()->create(['company_id' => $company->id, 'reseller_id' => null,
            'name' => 'Workflow '.$tenant, 'username' => 'wf_'.$tenant, 'password' => $password, 'status' => 1]);
        $role = Role::create(['name' => 'Admin', 'display_name' => 'Admin', 'company_id' => $company->id, 'guard_name' => 'sanctum']);
        foreach ($grants as $grant) {
            $role->givePermissionTo(Permission::findOrCreate($grant, 'sanctum'));
        }
        $user->assignRole($role);
        Auth::login($user);
        $staff = Staff::create(['company_id' => $company->id, 'user_id' => $user->id, 'staffId' => 'WF-'.$tenant,
            'name' => 'Workflow staff', 'status' => 'active']);
        $user->update(['staff_id' => $staff->id]);
        $network = Networks::factory()->create(['company_id' => $company->id, 'reseller_id' => null,
            'name' => 'Workflow Router '.$tenant, 'ip_address' => '127.0.0.1', 'web_port' => 1,
            'mikrotik_user' => 'fixture', 'mikrotik_password' => $password, 'status' => 1]);
        $package = Packages::create(['company_id' => $company->id, 'reseller_id' => null, 'network_id' => $network->id,
            'name' => 'Workflow Package '.$tenant, 'mikrotik_profile' => 'fixture', 'bandwidth' => '10M', 'price' => 500,
            'is_reseller_package' => 0, 'status' => 1]);
        if ($tenant === 'cp' && getenv('WF_E2E_WORKFLOW') === 'resellers') {
            // সাধারণ রিসেলারের বদলে সুনির্দিষ্ট Admin লক্ষ্যটি বেছে নিয়ে নিষেধাজ্ঞা যাচাই করি।
            $target = User::factory()->create(['company_id' => $company->id, 'reseller_id' => null,
                'name' => 'Workflow protected Admin', 'username' => 'wf_protected_admin', 'password' => $password, 'status' => 1]);
            $target->assignRole($role);
            $protected = Reseller::create(['company_id' => $company->id, 'reseller_id' => null, 'user_id' => $target->id,
                'network_id' => $network->id, 'name' => 'Workflow Admin reseller', 'username' => $target->username,
                'password' => $password, 'phone' => '01700000003', 'status' => 1, 'billing_type' => 'prepaid']);
            $target->update(['reseller_id' => $protected->id]);
            $ordinary = User::factory()->create(['company_id' => $company->id, 'reseller_id' => null,
                'name' => 'Workflow ordinary reseller', 'username' => 'wf_ordinary', 'password' => $password, 'status' => 1]);
            $ordinaryRole = Role::create(['company_id' => $company->id, 'name' => 'Reseller', 'display_name' => 'Reseller', 'guard_name' => 'sanctum']);
            $ordinary->assignRole($ordinaryRole);
            $decoy = Reseller::create(['company_id' => $company->id, 'reseller_id' => null, 'user_id' => $ordinary->id,
                'network_id' => $network->id, 'name' => 'Workflow ordinary reseller', 'username' => $ordinary->username,
                'password' => $password, 'phone' => '01700000004', 'status' => 1, 'billing_type' => 'prepaid']);
            $ordinary->update(['reseller_id' => $decoy->id]);
            expect($user->getRoleNames()->all())->toBe(['Admin']);
            expect($target->getRoleNames()->all())->toBe(['Admin']);
            expect($ordinary->hasRole('Admin'))->toBeFalse();
            $resellerFixture = ['isolatedDatabase' => true, 'fakeRouterAndNotifications' => true,
                'containsCustomerData' => false, 'tenant' => 'cp',
                'actor' => ['id' => $user->uuid, 'username' => $user->username],
                'target' => ['id' => $protected->uuid, 'name' => $protected->name, 'userId' => $target->uuid],
                'decoyId' => $decoy->uuid];
        }
        if ($tenant === 'cp') {
            $clientFixture = ['isolatedDatabase' => true, 'fakeRouterAndNotifications' => true, 'tenant' => 'cp',
                'network' => $network->only(['id', 'name']), 'package' => $package->only(['id', 'name']),
                'clientPayload' => ['status' => 1, 'billing_term' => 'prepaid', 'billing_type' => 'auto',
                    'payment_term' => 1, 'payment_deadline' => 11, 'invoice_day' => '01', 'discount' => 0]];
        }
    }
    $send = static function (array $message): void {
        fwrite(STDOUT, json_encode($message, JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR)."\n");
        fflush(STDOUT);
    };
    $send(['fixture' => ['client' => $clientFixture, 'reseller' => $resellerFixture, 'support' => ['isolatedDatabase' => true,
        'disposableDatabase' => 'sqlite_memory_workflows', 'syntheticImagesOnly' => true, 'containsCustomerData' => false]]]);
    $fixture = app();
    $connection = DB::connection();
    while (($line = fgets(STDIN)) !== false) {
        $message = json_decode($line, true, flags: JSON_THROW_ON_ERROR);
        Model::clearBootedModels();
        $web = require getenv('WF_E2E_BACKEND').'/bootstrap/app.php';
        $web->useStoragePath($storage);
        $web->afterResolving('db', fn (DatabaseManager $db) => $db->extend('sqlite', fn () => $connection));
        $web->make(ConsoleKernel::class)->bootstrap();
        Queue::fake();
        Notification::fake();
        Http::fake();
        Storage::persistentFake('local');
        $router = Mockery::mock(MikroTikService::class);
        $router->shouldReceive('getUser', 'getUsers', 'activeUserNames', 'getActiveUsers', 'getActiveUser')->andReturn([]);
        $router->shouldReceive('addUser', 'updateUser', 'deleteUser')->andReturn([]);
        $router->shouldReceive('updateClientName', 'updateClientPassword', 'updateClientStatus')->andReturn(true);
        $web->instance('mikrotik.connect', fn () => $router);
        $kernel = $web->make(Kernel::class);
        $server = ['HTTP_ACCEPT' => 'application/json', 'REMOTE_ADDR' => '127.0.0.1'];
        foreach ($message['headers'] as $name => $value) {
            $key = strtoupper(str_replace('-', '_', $name));
            $server[$key === 'CONTENT_TYPE' ? $key : 'HTTP_'.$key] = $value;
        }
        $files = [];
        $temporary = [];
        foreach ($message['files'] ?? [] as $upload) {
            $path = tempnam($storage, 'upload-');
            file_put_contents($path, base64_decode($upload['bytes'], true));
            $temporary[] = $path;
            $files[$upload['field']] = new UploadedFile($path, $upload['name'], $upload['type'], null, true);
        }
        $request = Request::create($message['url'], $message['method'], parameters: $message['form'] ?? [], files: $files,
            server: $server, content: base64_decode($message['body'], true));
        $response = $kernel->handle($request);
        if ($response instanceof StreamedResponse) {
            ob_start();
            $response->sendContent();
            $content = ob_get_clean();
        } else {
            $content = $response->getContent();
        }
        $send(['id' => $message['id'], 'status' => $response->getStatusCode(),
            'headers' => $response->headers->allPreserveCaseWithoutCookies(), 'body' => is_string($content) ? base64_encode($content) : '']);
        $kernel->terminate($request, $response);
        foreach ($temporary as $path) {
            @unlink($path);
        }
        Facade::clearResolvedInstances();
        $web->flush();
        Container::setInstance($fixture);
        Facade::setFacadeApplication($fixture);
        Model::setConnectionResolver($fixture->make('db'));
        Model::setEventDispatcher($fixture->make('events'));
        unset($request, $response, $kernel, $web, $content);
        gc_collect_cycles();
    }
    Container::setInstance($fixture);
    Facade::clearResolvedInstances();
    Facade::setFacadeApplication($fixture);
    Model::setConnectionResolver($fixture->make('db'));
    Model::setEventDispatcher($fixture->make('events'));
});
