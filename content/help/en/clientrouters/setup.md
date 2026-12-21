---
title: Client routers
summary: Open **Networks → Client routers** to get the three values that connect a client's own router to the app. After that, staff can change its Wi-Fi name and password and reboot it from the client view, without a visit.
keywords:
  - client routers
  - router
  - wifi password
  - tr-069
  - acs
language: en
translated_from_revision: "1"
---

Open **Networks → Client routers** to get the three values that connect a client's own router to the app. After that, staff can change its Wi-Fi name and password and reboot it from the client view, without a visit.

Client routers is an add-on. If the menu entry is missing, ask your provider to add it to your subscription, then give the permissions to your roles.

## Before you start

- The router must support TR-069 (also called CWMP). Look for a **CWMP** or **TR-069** page in the router's settings. Many low-cost retail models do not have one and cannot be connected.
- Someone has to enter the values in each router once. Do it when the router is installed.

## Get the login

1. Open **Networks → Client routers**.
2. If the page says your company has no router login yet, press **Create login**. Only company staff can create it. A reseller's staff use the login of their company.
3. The page now shows the **ACS URL**, the **ACS username** and the **ACS password**. Use the copy buttons.

The same three values go into every router of your company and of your resellers.

## Enter them in a router

1. Open the router's page and find the CWMP or TR-069 settings.
2. Switch **CWMP** and **Inform** on.
3. Set the inform interval to 300 seconds.
4. Enter the ACS URL, ACS username and ACS password.
5. Save, then reload the page and check that the values stayed.

A password manager in the browser may replace the username and password with its own. Check both fields before you save.

## Find the router on its client

The router shows up within a few minutes. It is linked by itself to the client whose PPPoE username it uses.

1. Open the client and press **Router**.
2. If the client has no router yet, a user with the link permission can press **Link router** and pick it from the routers that have no client.

## What staff can do

| Button | What it does | Permission |
|---|---|---|
| Change Wi-Fi | Sets a new Wi-Fi name, a new password, or both | client-routers.wifi |
| Reboot | Restarts the router; the client's internet stops for about a minute | client-routers.reboot |
| Refresh details | Asks the router for its Wi-Fi names and connected devices again | client-routers.view |
| Link router, Unlink | Links a router to the client by hand, or removes the link | client-routers.bind |

A request shows as **Done** when the router took it at once, **Waiting** until the router's next check-in (up to five minutes), or **Failed** with the router's reason.

## Limits

- The app never shows a Wi-Fi password. It can only set a new one.
- Some router models take a new Wi-Fi name but not a new password.
- A router that was reset to factory settings forgets the three values and stops checking in. Enter them again.
- A router that has not checked in for three days is listed on **System health**.
