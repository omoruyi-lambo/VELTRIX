# Second pass — catches everything missed by the first pass
# Handles: comments, file headers, breadcrumbs, metadata, partial phrases

$root = "C:\Users\USER\veltrix-bank"
$files = Get-ChildItem -Path $root -Recurse -Filter "*.js" |
  Where-Object { $_.FullName -notmatch "node_modules|\.next|\.git|package-lock|scripts" }

$count = 0

foreach ($file in $files) {
  $content = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
  $original = $content

  # Comments and file headers (safe to replace — no technical identifiers)
  $content = $content -replace '(?<!\w)VELTRIX(?!\w)', 'SORELO'
  # Catch Veltrix (mixed case) in user-visible contexts
  $content = $content -replace '(?<![a-z])Veltrix(?![a-z])', 'Sorelo'
  # Email domains
  $content = $content -replace '@veltrix\.com', '@sorelo.com'
  # Logo file
  $content = $content -replace 'veltrix-logo\.png', 'Sorelo-logo.png'

  if ($content -ne $original) {
    [System.IO.File]::WriteAllText($file.FullName, $content, [System.Text.Encoding]::UTF8)
    $count++
    Write-Host "Updated: $($file.Name)"
  }
}

Write-Host ""
Write-Host "Pass 2 complete — $count files updated"
