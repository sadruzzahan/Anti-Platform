import { shadcn } from "@clerk/themes";
import { publishableKeyFromHost } from "@clerk/react/internal";

export const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

export const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

export const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

export function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

export const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "#FF3C00",
    colorForeground: "#0A0A0A",
    colorMutedForeground: "#71717A",
    colorDanger: "#DC2626",
    colorBackground: "#FFFFFF",
    colorInput: "#FFFFFF",
    colorInputForeground: "#0A0A0A",
    colorNeutral: "#E4E4E7",
    fontFamily: "Inter, system-ui, sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden border border-zinc-200 shadow-xl",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-zinc-900 font-bold",
    headerSubtitle: "text-zinc-600",
    socialButtonsBlockButtonText: "text-zinc-900",
    formFieldLabel: "text-zinc-900",
    footerActionLink: "text-[#FF3C00] hover:text-[#E63600]",
    footerActionText: "text-zinc-600",
    dividerText: "text-zinc-500",
    identityPreviewEditButton: "text-[#FF3C00]",
    formFieldSuccessText: "text-emerald-600",
    alertText: "text-zinc-900",
    logoBox: "flex justify-center mb-2",
    logoImage: "h-12 w-12 rounded-md",
    socialButtonsBlockButton: "border border-zinc-200 hover:bg-zinc-50",
    formButtonPrimary: "bg-[#FF3C00] hover:bg-[#E63600] text-white",
    formFieldInput: "bg-white border border-zinc-200 text-zinc-900",
    footerAction: "text-zinc-600",
    dividerLine: "bg-zinc-200",
    alert: "border border-zinc-200 bg-zinc-50",
    otpCodeFieldInput: "border border-zinc-200 text-zinc-900",
    formFieldRow: "",
    main: "",
  },
};
