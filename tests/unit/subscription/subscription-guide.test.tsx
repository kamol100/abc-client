import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18next from "i18next";
import { beforeAll, describe, expect, it } from "vitest";
import { I18nextProvider, initReactI18next } from "react-i18next";
import SubscriptionGuide, { GUIDE_SECTIONS } from "@/components/subscription/subscription-guide";
import bn from "@/public/lang/bn.json";
import en from "@/public/lang/en.json";

const i18n = i18next.createInstance();

beforeAll(async () => {
  await i18n.use(initReactI18next).init({
    lng: "en",
    fallbackLng: "en",
    resources: { en: { translation: en }, bn: { translation: bn } },
    interpolation: { escapeValue: false },
  });
});

const openGuide = async () => {
  const user = userEvent.setup();
  render(
    <I18nextProvider i18n={i18n}>
      <SubscriptionGuide />
    </I18nextProvider>,
  );
  await user.click(screen.getByRole("button", { name: en.subscription.guide.button }));

  return { user, dialog: await screen.findByRole("dialog") };
};

describe("Subscription guide", () => {
  // তথ্য বোতামে চাপ দিলে অ্যাপের ভাষায় (ইংরেজি) সব অংশসহ নির্দেশিকা খোলে কিনা যাচাই করি।
  it("Subscription guide - Information button clicked: opens the guide in the app's language with every section", async () => {
    const { dialog } = await openGuide();

    expect(within(dialog).getByText(en.subscription.guide.intro)).toBeInTheDocument();
    for (const section of GUIDE_SECTIONS) {
      expect(within(dialog).getByRole("heading", { name: en.subscription.guide.sections[section].title })).toBeInTheDocument();
    }
    expect(within(dialog).getByText(en.subscription.guide.sections.free_addons.points[0])).toBeInTheDocument();
  });

  // ডায়ালগের ভেতরে বাংলা বেছে নিলে লেখা বাংলায় দেখায়, কিন্তু অ্যাপের ভাষা বদলায় না — তা যাচাই করি।
  it("Subscription guide - Bangla chosen in the dialog: shows the Bangla text and leaves the app's language alone", async () => {
    const { user, dialog } = await openGuide();

    await user.click(within(dialog).getByRole("tab", { name: "বাংলা" }));

    expect(within(dialog).getByText(bn.subscription.guide.intro)).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: bn.subscription.guide.sections.bills.title })).toBeInTheDocument();
    expect(within(dialog).queryByText(en.subscription.guide.intro)).not.toBeInTheDocument();
    expect(i18n.language).toBe("en");
  });

  // দুই ভাষাতেই প্রতিটি অংশের শিরোনাম ও সমান সংখ্যক পয়েন্ট আছে কিনা যাচাই করি।
  it("Subscription guide - Both languages: every section has a title and the same number of points", () => {
    for (const section of GUIDE_SECTIONS) {
      const english = en.subscription.guide.sections[section];
      const bangla = bn.subscription.guide.sections[section];

      expect(english.title.length).toBeGreaterThan(0);
      expect(bangla.title.length).toBeGreaterThan(0);
      expect(english.points.length).toBeGreaterThan(0);
      expect(bangla.points).toHaveLength(english.points.length);
    }
    expect(Object.keys(en.subscription.guide.sections)).toEqual([...GUIDE_SECTIONS]);
  });
});
