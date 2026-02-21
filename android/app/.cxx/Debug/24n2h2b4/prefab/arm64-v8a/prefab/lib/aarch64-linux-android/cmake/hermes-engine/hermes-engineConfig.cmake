if(NOT TARGET hermes-engine::libhermes)
add_library(hermes-engine::libhermes SHARED IMPORTED)
set_target_properties(hermes-engine::libhermes PROPERTIES
    IMPORTED_LOCATION "/root/.gradle/caches/transforms-4/c0f43dbe8cb80879b0834fcd68245fd4/transformed/jetified-hermes-android-0.74.2-debug/prefab/modules/libhermes/libs/android.arm64-v8a/libhermes.so"
    INTERFACE_INCLUDE_DIRECTORIES "/root/.gradle/caches/transforms-4/c0f43dbe8cb80879b0834fcd68245fd4/transformed/jetified-hermes-android-0.74.2-debug/prefab/modules/libhermes/include"
    INTERFACE_LINK_LIBRARIES ""
)
endif()

