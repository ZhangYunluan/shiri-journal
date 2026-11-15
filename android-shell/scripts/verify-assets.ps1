param([Parameter(Mandatory=$true)][string]$Apk)
$ErrorActionPreference='Stop'
$taskShell=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Add-Type -AssemblyName System.IO.Compression.FileSystem
$taskZip=[IO.Compression.ZipFile]::OpenRead([IO.Path]::GetFullPath($Apk))
try {
  $taskEntries=@($taskZip.Entries | Where-Object { $_.FullName.StartsWith('assets/public/') -and $_.Length -gt 0 })
  # ZIP entries may carry UTF-8 bytes without the UTF-8 flag; .NET then decodes them as cp437.
  # Restore the original name before matching it against the prepared www/ tree.
  function Restore-ZipName([string]$name) {
    try {
      $ansi=[Text.Encoding]::GetEncoding(936,[Text.EncoderFallback]::ExceptionFallback,[Text.DecoderFallback]::ExceptionFallback)
      $restored=[Text.Encoding]::UTF8.GetString($ansi.GetBytes($name))
      if ($restored.IndexOf([char]0xFFFD) -lt 0 -and $restored.IndexOf('?') -lt 0) { return $restored }
    } catch {}
    return $name
  }
  $taskEntryNames=@{}
  foreach ($taskEntry in $taskEntries) { $taskEntryNames[(Restore-ZipName $taskEntry.FullName)]=$true }
  $taskSourceRoot=[IO.Path]::GetFullPath((Join-Path $taskShell 'www')) + [IO.Path]::DirectorySeparatorChar
  foreach ($taskEntry in $taskEntries) {
    $taskEntryName=Restore-ZipName $taskEntry.FullName
    $taskSource=[IO.Path]::GetFullPath((Join-Path $taskSourceRoot $taskEntryName.Substring(14)))
    if (-not $taskSource.StartsWith($taskSourceRoot,[StringComparison]::OrdinalIgnoreCase)) { throw 'Unsafe asset path' }
    if (-not (Test-Path -LiteralPath $taskSource -PathType Leaf)) { throw ('Packaged asset path differs from prepared source: ' + $taskEntryName) }
    $taskStream=$taskEntry.Open()
    try { $taskHash=(Get-FileHash -InputStream $taskStream -Algorithm SHA256).Hash } finally { $taskStream.Dispose() }
    if ($taskHash -ne (Get-FileHash -LiteralPath $taskSource -Algorithm SHA256).Hash) { throw ('Packaged bytes differ: ' + $taskEntryName) }
  }
  # Check the opposite direction too: no prepared model or script can silently disappear.
  foreach ($taskFile in Get-ChildItem -LiteralPath $taskSourceRoot -File -Recurse) {
    $taskName='assets/public/' + $taskFile.FullName.Substring($taskSourceRoot.Length).Replace('\','/')
    if (-not $taskEntryNames.ContainsKey($taskName)) { throw ('Asset missing from APK: ' + $taskName) }
  }
  if (@($taskZip.Entries | Where-Object { $_.FullName -match '\.jks$|signing.properties|\.env$|backup.*\.zip$|\.git/' }).Count) { throw 'Private file detected in APK' }
  Write-Output "Verified $($taskEntries.Count) packaged assets: exact paths and SHA-256, no signing keys or backups."
} finally { $taskZip.Dispose() }
