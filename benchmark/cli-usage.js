import { writeSync } from 'node:fs'

process.on('exit', () => {
  const { userCPUTime, systemCPUTime, maxRSS } = process.resourceUsage()
  writeSync(1, JSON.stringify({ cpuMs: (userCPUTime + systemCPUTime) / 1000, peakRssKiB: maxRSS }) + '\n')
})
