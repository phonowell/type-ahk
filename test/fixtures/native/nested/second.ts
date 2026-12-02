import { DescribeWindow } from '../窗口 library/windows.ahk'

export function second(): string {
  return DescribeWindow('terminal')
}
