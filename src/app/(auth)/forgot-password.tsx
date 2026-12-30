import { router } from "expo-router";

import EmailStep from "@/components/auth/ForgotPasswordScreen /EmailStep";
import ForgotPasswordHeader from "@/components/auth/ForgotPasswordScreen /ForgotPasswordHeader";
import OtpStep from "@/components/auth/ForgotPasswordScreen /OtpStep";
import ResetPasswordStep from "@/components/auth/ForgotPasswordScreen /ResetPasswordStep";
import SuccessStep from "@/components/auth/ForgotPasswordScreen /SuccessStep";
import { useAuth } from "@/contexts/AuthContext";
import { authService } from "@/services/auth.service";
import { showToast } from "@/utils/toast";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  View,
} from "react-native";

const TIMER_LENGTH = 60;

export default function ForgotPasswordScreen() {
  const { recovering } = useAuth();
  const [step, setStep] = useState<Step>(recovering ? "password" : "email");
  useEffect(() => {
    if (recovering) setStep("password");
  }, [recovering]);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timer, setTimer] = useState(TIMER_LENGTH);

  useEffect(() => {
    if (!isTimerActive) return;

    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsTimerActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerActive]);

  const otpRefs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  // Step 1: Send OTP
  const handleSendOTP = async (values: EmailTypes) => {
    const emailValue = values.email;

    if (!emailValue) {
      showToast.warning("Email Required", "Please enter your email address");
      return;
    }

    setEmail(emailValue);
    setLoading(true);
    const result = await authService.sendPasswordResetOTP(emailValue);

    if (result.error) {
      showToast.error("Failed", result.error.message || "Failed to send OTP");
      setLoading(false);
      return;
    }

    setLoading(false);
    setStep("otp");
    setTimer(TIMER_LENGTH); // Reset timer
    setIsTimerActive(true); // Start timer after successful OTP send
    showToast.success("OTP Sent!", "Check your email for the verification code");
  };

  // Step 2: Verify OTP

  const handleVerifyOTP = async (values: OtpTypes) => {
    const otpCode = values.otp.join("");

    if (otpCode.length !== 6) {
      showToast.warning("Invalid OTP", "Please enter the 6-digit code");
      return;
    }
    setLoading(true);
    const result = await authService.verifyOTP(email, otpCode);

    if (result.error) {
      showToast.error("Failed", result.error.message || "Failed to reset password");
      setLoading(false);
      return;
    }

    setLoading(false);
    setStep("password");
  };
  // Step 3: Reset Password
  const handleResetPassword = async (values: ResetPasswordTypes) => {
    setLoading(true);
    const result = await authService.resetPassword(values.password);

    if (result.error) {
      showToast.error("Failed", result.error.message || "Failed to reset password");
      setLoading(false);
      return;
    }

    setLoading(false);
    setStep("success");
    showToast.success("Success!", "Your password has been reset");
  };

  // Resend OTP
  const handleResendOTP = async () => {
    if (timer > 0) return; // Prevent resend if timer is still active

    setLoading(true);
    const result = await authService.sendPasswordResetOTP(email);

    if (result.error) {
      showToast.error("Failed", "Could not resend OTP");
      setLoading(false);
    } else {
      showToast.success("OTP Sent!", "Check your email");
      setOtp(["", "", "", "", "", ""]);
      setTimer(TIMER_LENGTH); // Reset timer
      setIsTimerActive(true); // Start timer
      setLoading(false);
    }
  };

  // Success Screen
  if (step === "success") {
    return <SuccessStep />;
  }

  return (
    <View className="flex-1 bg-white dark:bg-gray-900">
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <ForgotPasswordHeader
        step={step}
        email={email}
        onBackPress={() => {
          if (!loading && step !== "password") {
            if (step === "email") router.back();
            else setStep("email");
          }
        }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="px-6 pt-8">
            {/* Step 1: Email Input */}
            {step === "email" && (
              <EmailStep initialValues={{ email }} loading={loading} onSubmit={handleSendOTP} />
            )}

            {/* Step 2: OTP Input */}
            {step === "otp" && (
              <OtpStep
                timer={timer}
                otpRefs={otpRefs}
                handleResendOTP={handleResendOTP}
                loading={loading}
                onSubmit={handleVerifyOTP}
                initialValues={{ email, otp }}
              />
            )}

            {/* Step 3: New Password */}
            {step === "password" && (
              <ResetPasswordStep
                showPassword={showPassword}
                loading={loading}
                onSubmit={handleResetPassword}
                setShowPassword={setShowPassword}
              />
            )}
            {/* Back to Sign In */}
            <Pressable
              onPress={async () => {
                if (loading) return;
                if (step === "password") await authService.signOut();
                router.replace("/(auth)/sign-in");
              }}
              className="flex-row items-center justify-center gap-2 py-3"
            >
              <Ionicons name="arrow-back" size={16} color="#3399FF" />
              <Text className="font-dm-sans-semibold text-primary-500">Back to Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
