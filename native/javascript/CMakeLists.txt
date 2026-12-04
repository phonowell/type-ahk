cmake_minimum_required(VERSION 3.20)
project(type_ahk_javascript LANGUAGES C)

include(FetchContent)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
set(QJS_ENABLE_INSTALL OFF CACHE BOOL "Install QuickJS targets")
set(BUILD_SHARED_LIBS OFF CACHE BOOL "Build QuickJS as a shared library")
FetchContent_Declare(quickjs
    URL https://codeload.github.com/quickjs-ng/quickjs/tar.gz/d7215b0ad3fc2c562e8317fd9bca058fd4863804
    URL_HASH SHA256=a49defe70cbcae9226d9fac025af116e87ebae2440dcff1ca3c80b79e1cdef0b
    DOWNLOAD_EXTRACT_TIMESTAMP TRUE)
FetchContent_MakeAvailable(quickjs)

add_library(type-ahk-js SHARED bridge.c)
if(WIN32)
    enable_language(RC)
    configure_file(license.rc.in license.rc @ONLY)
    target_sources(type-ahk-js PRIVATE "${CMAKE_CURRENT_BINARY_DIR}/license.rc")
endif()
target_link_libraries(type-ahk-js PRIVATE qjs)
set_target_properties(type-ahk-js PROPERTIES PREFIX "")
