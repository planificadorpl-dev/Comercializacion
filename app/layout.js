import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { UserProvider } from "@/components/providers/user-provider";
import { ModulesProvider } from "@/components/providers/modules-provider";
import { AsesorProvider } from "@/components/providers/asesor-provider";
import { SidebarProvider } from "@/components/providers/sidebar-provider";
import { MobileBottomNav } from "@/components/dashboard/mobile-nav";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
  weight: ["300", "400", "500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
  weight: ["400", "500"],
});

const VISION_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('comercializacion_vision_theme')||localStorage.getItem('monitor_vision_theme');if(t==='light'||t==='warm'||t==='dark'||t==='elevenlabs'){document.documentElement.dataset.visionTheme=t;}var s=localStorage.getItem('comercializacion_vision_scale')||localStorage.getItem('monitor_vision_scale');if(s==='100'||s==='115'||s==='130'){document.documentElement.dataset.visionScale=s;}}catch(e){}})();`;

export const metadata = {
  title: "Comercialización",
  description: "Panel de control para monitoreo y análisis de rendimiento de comercialización con datos sincronizados en tiempo real",
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${inter.variable} ${geistMono.variable} ${plusJakartaSans.className} bg-white text-[#09090B]`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: VISION_BOOT_SCRIPT }} />
      </head>
      <body className={`${plusJakartaSans.className} antialiased min-h-screen bg-white text-[#09090B] font-sans selection:bg-neutral-900 selection:text-white`}>
        <UserProvider>
          <ModulesProvider>
            <SidebarProvider>
              <AsesorProvider>
                {children}
                <MobileBottomNav />
              </AsesorProvider>
            </SidebarProvider>
          </ModulesProvider>
        </UserProvider>
      </body>
    </html>
  );
}

