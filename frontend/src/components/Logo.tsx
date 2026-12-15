import darkLogo from "@/assets/codeit-logo-light.png";
import lightLogo from "@/assets/CodeIt-logo-Image-white-01.png";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  const { theme } = useTheme();
  return <img src={theme === "dark" ? lightLogo : darkLogo} alt="CodeIt" className={cn("h-8 w-auto", className)} />;
}
