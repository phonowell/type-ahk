TestAppCommand(side) {
    return Format('"{}" /ErrorStdOut=UTF-8 "{}" "{}"', EnvGet("AHK_EXE"), EnvGet("TYPE_AHK_TEST_TARGET"), side)
}
