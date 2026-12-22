import { useLocale } from "@innate/ui"

/** 键盘用户的第一个 Tab stop；仅聚焦时显示，不改变壳布局。 */
export function ShellSkipLink() {
  const { t } = useLocale()
  return (
    <a
      href="#shell-main"
      className="skip-link bg-primary text-primary-foreground fixed left-4 top-2 z-[100] -translate-y-24 rounded-md px-4 py-2 text-sm focus:translate-y-0"
      data-testid="shell-skip-link"
    >
      {t("shell.nav.skip")}
    </a>
  )
}
