import Image from "next/image";
import { BUSINESS_NAME } from "@/lib/constants";

/**
 * The Vinald wordmark. `tone="light"` is the white artwork for dark
 * backgrounds; the default navy version is for light backgrounds.
 * Size it with a height class (e.g. "h-10"); width follows the aspect ratio.
 */
export function BrandLogo({
  tone = "dark",
  className = "h-10",
  priority,
}: {
  tone?: "dark" | "light";
  className?: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={tone === "light" ? "/images/logo-white.png" : "/images/logo.png"}
      alt={BUSINESS_NAME}
      width={1085}
      height={677}
      priority={priority}
      className={`w-auto ${className}`}
    />
  );
}
