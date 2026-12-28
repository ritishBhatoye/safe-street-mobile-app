import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import type { AuthError, User } from "@supabase/supabase-js";

export interface SignUpData {
  email: string;
  password: string;
  name: string;
}

export interface SignInData {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User | null;
  error: AuthError | null;
}

class AuthService {
  /**
   * Sign up a new user
   */
  async signUp({ email, password, name }: SignUpData): Promise<AuthResponse> {
    try {
      if (!isSupabaseConfigured)
        throw new Error("Supabase is not configured. Check the project environment variables.");
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name,
          },
        },
      });

      if (error) {
        return { user: null, error };
      }

      // Create user profile
      if (data.user && data.session) {
        await this.createUserProfile(data.user.id, email, name);
      }

      return { user: data.user, error: null };
    } catch (error) {
      return {
        user: null,
        error: error as AuthError,
      };
    }
  }

  /**
   * Sign in an existing user
   */
  async signIn({ email, password }: SignInData): Promise<AuthResponse> {
    try {
      if (!isSupabaseConfigured)
        throw new Error("Supabase is not configured. Check the project environment variables.");
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { user: null, error };
      }

      return { user: data.user, error: null };
    } catch (error) {
      return {
        user: null,
        error: error as AuthError,
      };
    }
  }

  /**
   * Sign out the current user
   */
  async signOut(): Promise<{ error: AuthError | null }> {
    try {
      const user = await this.getCurrentUser();
      if (user) await supabase.from("profiles").update({ push_token: null }).eq("id", user.id);
      const result = await supabase.auth.signOut();
      return { error: result.error };
    } catch (error) {
      return { error: error as AuthError };
    }
  }

  /**
   * Send password reset email
   */
  // async resetPassword(email: string): Promise<{ error: AuthError | null }> {
  //   try {
  //     const result = await supabase.auth.resetPasswordForEmail(email, {
  //       redirectTo: "safestreet://reset-password",
  //     });
  //     return { error: result.error };
  //   } catch (error) {
  //     return { error: error as AuthError };
  //   }
  // }

  /**
   * Send OTP for password reset (mobile-friendly)
   */
  async sendPasswordResetOTP(email: string): Promise<{ error: AuthError | null }> {
    try {
      if (!isSupabaseConfigured)
        throw new Error("Supabase is not configured. Check the project environment variables.");
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      return { error };
    } catch (error) {
      return { error: error as AuthError };
    }
  }

  /**
   * Verify OTP and reset password
   */

  async verifyOTP(email: string, otp: string): Promise<{ error: AuthError | null }> {
    try {
      // Verify OTP
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: otp,
        type: "recovery",
      });

      if (verifyError) {
        return { error: verifyError };
      }

      return { error: null };
    } catch (error) {
      return { error: error as AuthError };
    }
  }
  async resetPassword(newPassword: string): Promise<{ error: AuthError | null }> {
    try {
      // Update password
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateError) {
        return { error: updateError };
      }

      // Sign out immediately after password reset
      // This prevents auto-redirect to home
      const { error: signOutError } = await supabase.auth.signOut();

      return { error: signOutError };
    } catch (error) {
      return { error: error as AuthError };
    }
  }

  /**
   * Get current user
   */
  async getCurrentUser(): Promise<User | null> {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      return user;
    } catch (error) {
      return null;
    }
  }

  /**
   * Get current session
   */
  async getSession() {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      return session;
    } catch (error) {
      return null;
    }
  }

  /**
   * Create user profile in database
   */
  private async createUserProfile(userId: string, email: string, name: string) {
    try {
      const result = await supabase.from("profiles").insert({
        id: userId,
        email,
        name,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (result.error) {
        console.error("Error creating user profile:", result.error);
      }
    } catch (error) {
      console.error("Error creating user profile:", error);
    }
  }

  /**
   * Sign in with Google
   */
  async signInWithGoogle() {
    return this.signInWithProvider("google");
  }

  async signInWithApple() {
    return this.signInWithProvider("apple");
  }

  private async signInWithProvider(provider: "google" | "apple") {
    try {
      if (!isSupabaseConfigured)
        throw new Error("Supabase is not configured. Check the project environment variables.");
      const redirectTo = Linking.createURL("/");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo, skipBrowserRedirect: Platform.OS !== "web" },
      });
      if (error || Platform.OS === "web" || !data.url) return { data, error };
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success") return { data: null, error: null };
      const code = new URL(result.url).searchParams.get("code");
      if (!code) throw new Error("Sign-in response did not contain an authorization code.");
      return await supabase.auth.exchangeCodeForSession(code);
    } catch (error) {
      return { data: null, error: error as AuthError };
    }
  }
}

export const authService = new AuthService();
