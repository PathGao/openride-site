# The openride firmware UI + core as WebAssembly (scripts/gen.sh runs this with emcmake).
#   OPENRIDE: an openride checkout with firmware/; SIFLI_SDK: its LVGL and cJSON copies; MAP_FILE: a Mapsforge .map
cmake_minimum_required(VERSION 3.20)
project(openride_web C)
set(CMAKE_C_STANDARD 11)
set(FW ${OPENRIDE}/firmware)
set(LVGL_DIR ${SIFLI_SDK}/external/lvgl_v9)
set(CJSON_DIR ${SIFLI_SDK}/external/cJSON-1.7.17)

file(GLOB_RECURSE LVGL_SRC ${LVGL_DIR}/src/*.c)
add_library(lvgl STATIC ${LVGL_SRC})
target_include_directories(lvgl PUBLIC ${LVGL_DIR} ${FW}/ui ${FW}/sim)
target_compile_definitions(lvgl PUBLIC LV_CONF_INCLUDE_SIMPLE)
target_compile_options(lvgl PRIVATE -w)

# Same sources as the simulator's core library (firmware/sim/CMakeLists.txt), sensor hub client included.
set(HUB ${FW}/sensor-hub)
file(GLOB CORE_SRC ${FW}/core/*.c ${FW}/core/proto/openride/link/*.pb.c ${FW}/core/proto/openride/hub/*.pb.c)
add_library(core STATIC ${CORE_SRC} ${HUB}/common/hub_frame.c ${HUB}/common/hub_wire.c ${HUB}/host/hub_client.c
    ${FW}/third_party/nanopb/pb_common.c ${FW}/third_party/nanopb/pb_encode.c ${FW}/third_party/nanopb/pb_decode.c)
target_include_directories(core PUBLIC ${FW}/core ${FW}/core/proto ${FW}/third_party/nanopb ${HUB}/common ${HUB}/host)
target_compile_options(core PRIVATE -w)

file(GLOB UI_SRC ${FW}/ui/*.c ${FW}/ui/fonts/*.c)
add_library(ui STATIC ${UI_SRC} ${FW}/hal/hal_compose_sw.c ${CJSON_DIR}/cJSON.c)
target_include_directories(ui PUBLIC ${FW}/ui ${FW}/hal ${CJSON_DIR})
target_link_libraries(ui PUBLIC lvgl core)
target_compile_options(ui PRIVATE -w)

add_executable(fw web_main.c ${FW}/sim/sim_world.c ${FW}/sim/sim_replay.c ${FW}/sim/sim_map.c)
target_include_directories(fw PRIVATE ${FW}/sim ${FW}/host_test)
target_link_libraries(fw ui)
target_link_options(fw PRIVATE -O2 -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createFirmware -sALLOW_MEMORY_GROWTH=1
    -sENVIRONMENT=web -sEXPORTED_RUNTIME_METHODS=ccall,cwrap,HEAPU8,HEAPU16,HEAPF32,UTF8ToString
    "SHELL:--preload-file ${FW}/ui/fonts/ui_font_cn16.bin@/fonts/ui_font_cn16.bin"
    "SHELL:--preload-file ${FW}/ui/fonts/ui_font_cn21a.bin@/fonts/ui_font_cn21a.bin"
    "SHELL:--preload-file ${FW}/ui/fonts/ui_font_cn21b.bin@/fonts/ui_font_cn21b.bin"
    "SHELL:--preload-file ${FW}/sim/replay/synthetic@/replay/synthetic"
    "SHELL:--preload-file ${MAP_FILE}@/map/macau.map")
target_compile_options(fw PRIVATE -O2)
