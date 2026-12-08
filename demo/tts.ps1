param([string]$Dir)
Add-Type -AssemblyName System.Speech
$lines = Get-Content -Raw -Path (Join-Path $Dir 'narration.json') | ConvertFrom-Json
$out = Join-Path $Dir 'voice'
New-Item -ItemType Directory -Force $out | Out-Null
$durations = @()
for ($i = 0; $i -lt $lines.Count; $i++) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.SelectVoice('Microsoft Zira Desktop')
  $s.Rate = 0
  $wav = Join-Path $out ("seg{0:D2}.wav" -f $i)
  $s.SetOutputToWaveFile($wav)
  $s.Speak([string]$lines[$i])
  $s.Dispose()
  $bytes = (Get-Item $wav).Length
  # 16-bit mono 22050 Hz PCM from System.Speech default: 44100 bytes/s
  $durations += [math]::Round(($bytes - 44) / 44100 * 1000)
}
$durations | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $Dir 'durations.json')
