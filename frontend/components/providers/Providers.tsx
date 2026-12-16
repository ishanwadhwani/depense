"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { ToastProvider } from "@/components/ToastProvider";
import { ConfirmProvider } from "@/components/providers/ConfirmProvider";
import SmoothScroll from "@/components/providers/SmoothScroll";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    // reducedMotion="user": if the device asks for less motion, movement is
    // dropped and only fades remain.
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <ConfirmProvider>
              <SmoothScroll />
              {children}
            </ConfirmProvider>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
