#!/bin/bash
set -eu
if [ "$(uname -s)" != Darwin ]; then
  echo "This helper is for macOS. See README for the SDK components." >&2
  exit 1
fi
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if ! command -v brew >/dev/null; then
  echo "Install Homebrew from https://brew.sh first or use the manual SDK setup in README." >&2
  exit 1
fi
export HOMEBREW_NO_ANALYTICS=1
if ! /usr/libexec/java_home -F -v 21 >/dev/null 2>&1; then
  brew install --cask temurin@21
fi
export JAVA_HOME="$(/usr/libexec/java_home -F -v 21)"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
if ! command -v sdkmanager >/dev/null; then
  brew install --cask android-commandlinetools
fi
# sdkmanager prompts for applicable licences. Leave acceptance to the developer.
sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-37" "build-tools;37.0.0" "ndk;27.1.12297006" "cmake;3.30.5"
echo "Android command-line components installed in $ANDROID_HOME."
