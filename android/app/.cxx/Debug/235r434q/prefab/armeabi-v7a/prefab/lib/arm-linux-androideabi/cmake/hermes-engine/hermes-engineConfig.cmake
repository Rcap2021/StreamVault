if(NOT TARGET hermes-engine::libhermes)
add_library(hermes-engine::libhermes SHARED IMPORTED)
set_target_properties(hermes-engine::libhermes PROPERTIES
    IMPORTED_LOCATION "/root/.gradle/caches/transforms-4/1ed30335dc108a2326e9104f003d18dd/transformed/jetified-hermes-android-0.74.2-debug/prefab/modules/libhermes/libs/android.armeabi-v7a/libhermes.so"
    INTERFACE_INCLUDE_DIRECTORIES "/root/.gradle/caches/transforms-4/1ed30335dc108a2326e9104f003d18dd/transformed/jetified-hermes-android-0.74.2-debug/prefab/modules/libhermes/include"
    INTERFACE_LINK_LIBRARIES ""
)
endif()

