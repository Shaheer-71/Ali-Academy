const fs = require("fs");
const path = require("path");

// On EAS builds the file comes from the GOOGLE_SERVICES_JSON secret. Locally it is
// gitignored and usually absent, so only reference it when it actually exists.
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON ??
  (fs.existsSync(path.join(__dirname, "google-services.json"))
    ? "./google-services.json"
    : undefined);

module.exports = {
  expo: {
    name: "Ali Academy",
    slug: "aliacademy",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./src/assets/icons/logo.png",
    scheme: "myapp",
    userInterfaceStyle: "automatic",
    ios: {
      bundleIdentifier: "com.kodex.aliacademy",
      supportsTablet: true,
      infoPlist: {
        UIAppFonts: [
          "Inter-Regular.ttf",
          "Inter-Medium.ttf",
          "Inter-SemiBold.ttf",
        ],
      },
    },
    android: {
      package: "com.kodex.aliacademy",
      ...(googleServicesFile ? { googleServicesFile } : {}),
      adaptiveIcon: {
        foregroundImage: "./src/assets/icons/logo.png",
        backgroundColor: "#ffffff",
      },
    },
    web: {
      bundler: "metro",
      output: "single",
      favicon: "./src/assets/icons/logo.png",
    },
    plugins: [
      "expo-router",
      "expo-font",
      "expo-web-browser",
      "@react-native-community/datetimepicker",
      "expo-sharing",
      [
        "expo-splash-screen",
        {
          image: "./src/assets/icons/splashscreen.png",
          resizeMode: "cover",
          backgroundColor: "#ffffff",
        },
      ],
      "expo-status-bar",
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: "5a795fd2-272d-4166-8ae4-ab63ec233b19",
      },
    },
    owner: "devshaheer",
  },
};
