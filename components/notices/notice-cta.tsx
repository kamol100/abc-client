"use client";

import MyButton from "@/components/my-button";
import type { ButtonProps } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import { isExternalUrl, localized } from "@/components/notices/notice-text";
import type { NoticeItem } from "@/components/notices/notice-types";

interface NoticeCtaProps {
  cta: NonNullable<NoticeItem["cta"]>;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
  onClick?: () => void;
}

/** The notice's button: an in-app path opens here, an https link opens in a new tab. */
export function NoticeCta({ cta, variant = "outline", size = "sm", className, onClick }: NoticeCtaProps) {
  const { language } = useLanguage();
  const label = localized(cta.label, language);

  if (isExternalUrl(cta.url)) {
    return (
      <MyButton asChild icon={false} variant={variant} size={size} className={className}>
        <a href={cta.url} target="_blank" rel="noopener noreferrer" onClick={onClick}>
          {label}
        </a>
      </MyButton>
    );
  }

  return (
    <MyButton icon={false} url={cta.url} variant={variant} size={size} className={className} onClick={onClick}>
      {label}
    </MyButton>
  );
}
