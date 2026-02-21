# Add project specific ProGuard rules here.
# React Native
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }

# StreamVault
-keep class com.streamvault.app.** { *; }

# react-native-vector-icons
-keep class com.oblador.vectoricons.** { *; }

# react-native-video (ExoPlayer)
-keep class com.google.android.exoplayer2.** { *; }
-keep class com.yqritc.** { *; }

# MMKV
-keep class com.tencent.mmkv.** { *; }

# SQLite
-keep class org.pgsqlite.** { *; }
