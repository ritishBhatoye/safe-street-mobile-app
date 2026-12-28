import { signInSchema } from "@/utils/validations/authValidation";
import { FormikProps, useFormik } from "formik";
import React from "react";
import { Keyboard, View, Text, TouchableOpacity } from "react-native";
import { Button, Divider, Input } from "../atoms";
import OAuthAction from "../auth/SignInForm/OAuthAction";
import { router } from "expo-router";
import AuthWrapper from "../elements/AuthWrapper";
import TouchCTA from "../elements/TouchCTA";

const SignInForm = ({
  initialValues,
  onSubmit,
  loading,
  handleOAuth,
}: SignInFormProps & {
  handleOAuth: (social: "google" | "apple") => void;
}) => {
  const formik: FormikProps<SignInFormType> = useFormik<SignInFormType>({
    initialValues: initialValues || { email: "", password: "" },
    validationSchema: signInSchema,
    onSubmit: (values) => {
      Keyboard.dismiss();
      onSubmit(values);
    },
  });

  return (
    <AuthWrapper
      title={"Welcome Back"}
      subTitle={"Sign in to stay safe and connected"}
      gradColors={["#3399FF", "#0080FF"]}
    >
      <>
        <View>
          <Input
            label="Email"
            placeholder="your.email@example.com"
            value={formik.values.email}
            onValueChange={formik.handleChange("email")}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            onBlur={formik.handleBlur("email")}
            touched={formik.touched.email}
            error={formik.errors.email}
            variant="outline"
            className="mb-4"
            labelClassName="font-dm-sans-medium text-gray-700 dark:text-gray-300"
          />

          <Input
            label="Password"
            placeholder="Enter your password"
            value={formik.values.password}
            onValueChange={formik.handleChange("password")}
            isPassword
            autoComplete="current-password"
            onBlur={formik.handleBlur("password")}
            touched={formik.touched.password}
            error={formik.errors.password}
            variant="outline"
            className="mb-2"
            labelClassName="font-dm-sans-medium text-gray-700 dark:text-gray-300"
          />
          <TouchCTA
            className="mb-6 self-end"
            title={"Forgot Password?"}
            onPress={() => router.push("/(auth)/forgot-password")}
          />
          <Button
            title={loading ? "Signing In..." : "Sign In"}
            onPress={() => formik.handleSubmit()}
            loading={loading}
            disabled={!formik.values.email || !formik.values.password || loading}
            className="mb-6"
          />
        </View>
        {/* Divider */}
        <View className="mb-6 flex-row items-center gap-4">
          <Divider className="flex-1" />
          <Text className="font-dm-sans text-sm text-gray-500 dark:text-gray-400">
            Or continue with
          </Text>
          <Divider className="flex-1" />
        </View>

        {/* Social Sign In */}
        <OAuthAction handlePress={handleOAuth} />
        {/* Sign Up Link */}
        <View className="flex-row items-center justify-center gap-1">
          <Text className="font-dm-sans text-gray-600 dark:text-gray-400">
            Don&apos;t have an account?
          </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
            <Text className="font-dm-sans-bold text-primary-500">Sign Up</Text>
          </TouchableOpacity>
        </View>
      </>
    </AuthWrapper>
  );
};

export default SignInForm;
