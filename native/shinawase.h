#pragma once
#include <stddef.h>
#include <stdint.h>

/* Same layout as echo_bridge::shinawase::native::Context.
 * Rust object pointers require the exact nativeBuild/toolchain/dependencies. */
typedef struct ShinawaseContext {
    uint32_t abi;
    uint32_t event; /* load=0, render=1, invoke=2, retire=3 */
    void *app;
    void *window;
    void *view;
    void *element;
    const uint8_t *view_name;
    size_t view_name_len;
    const uint8_t *input;
    size_t input_len;
} ShinawaseContext;

#ifdef __cplusplus
extern "C" {
#endif
#ifdef _WIN32
#define SHINAWASE_EXPORT __declspec(dllexport)
#else
#define SHINAWASE_EXPORT __attribute__((visibility("default")))
#endif
SHINAWASE_EXPORT const char *Shinawase_HostBuild_v1(void);
SHINAWASE_EXPORT int32_t Shinawase_Entry_v1(ShinawaseContext *context);
#ifdef __cplusplus
}
#endif
