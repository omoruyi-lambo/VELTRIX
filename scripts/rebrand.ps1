$files = Get-ChildItem -Path "C:\Users\USER\veltrix-bank" -Recurse -Include "*.js","*.jsx","*.mjs" |
  Where-Object { $_.FullName -notmatch "node_modules|\.next|\.git|package-lock" }

$count = 0

foreach ($file in $files) {
  $content = Get-Content $file.FullName -Raw -Encoding UTF8
  $updated = $content `
    -replace 'VELTRIX Assistant', 'SORELO Assistant' `
    -replace 'VELTRIX Support Assistant', 'SORELO Support Assistant' `
    -replace '\[VELTRIX\]', '[SORELO]' `
    -replace 'support@veltrix\.com', 'support@sorelo.com' `
    -replace 'security@veltrix\.com', 'security@sorelo.com' `
    -replace 'business@veltrix\.com', 'business@sorelo.com' `
    -replace 'accessibility@veltrix\.com', 'accessibility@sorelo.com' `
    -replace 'legal@veltrix\.com', 'legal@sorelo.com' `
    -replace 'privacy@veltrix\.com', 'privacy@sorelo.com' `
    -replace 'veltrix-logo\.png', 'Sorelo-logo.png' `
    -replace "alt='VELTRIX'", "alt='SORELO'" `
    -replace 'alt="VELTRIX"', 'alt="SORELO"' `
    -replace 'VELTRIX — Banking', 'SORELO — Banking' `
    -replace 'VELTRIX is a premium', 'SORELO is a premium' `
    -replace 'VELTRIX is an international', 'SORELO is an international' `
    -replace 'VELTRIX is a technology', 'SORELO is a technology' `
    -replace 'VELTRIX provides', 'SORELO provides' `
    -replace 'VELTRIX platform', 'SORELO platform' `
    -replace 'VELTRIX account', 'SORELO account' `
    -replace 'VELTRIX accounts', 'SORELO accounts' `
    -replace 'VELTRIX Transfer', 'SORELO Transfer' `
    -replace 'VELTRIX transfer', 'SORELO transfer' `
    -replace 'VELTRIX Customer', 'SORELO Customer' `
    -replace 'VELTRIX customer', 'SORELO customer' `
    -replace 'VELTRIX Banking', 'SORELO Banking' `
    -replace 'VELTRIX banking', 'SORELO banking' `
    -replace 'VELTRIX Business', 'SORELO Business' `
    -replace 'VELTRIX business', 'SORELO business' `
    -replace 'VELTRIX internal', 'SORELO internal' `
    -replace 'VELTRIX Investments', 'SORELO Investments' `
    -replace 'VELTRIX investment', 'SORELO investment' `
    -replace 'VELTRIX Support', 'SORELO Support' `
    -replace 'VELTRIX support', 'SORELO support' `
    -replace 'VELTRIX Services', 'SORELO Services' `
    -replace 'VELTRIX journey', 'SORELO journey' `
    -replace 'Join VELTRIX', 'Join SORELO' `
    -replace 'join VELTRIX', 'join SORELO' `
    -replace 'with VELTRIX', 'with SORELO' `
    -replace 'through VELTRIX', 'through SORELO' `
    -replace 'at VELTRIX', 'at SORELO' `
    -replace 'About VELTRIX', 'About SORELO' `
    -replace 'about VELTRIX', 'about SORELO' `
    -replace 'Invest with VELTRIX', 'Invest with SORELO' `
    -replace 'Open your VELTRIX', 'Open your SORELO' `
    -replace 'your VELTRIX account', 'your SORELO account' `
    -replace 'your VELTRIX journey', 'your SORELO journey' `
    -replace 'VELTRIX DEMO', 'SORELO' `
    -replace '"VELTRIX"', '"SORELO"' `
    -replace "'VELTRIX'", "'SORELO'" `
    -replace 'siteName: "VELTRIX"', 'siteName: "SORELO"' `
    -replace "siteName: 'VELTRIX'", "siteName: 'SORELO'" `
    -replace 'title: "VELTRIX', 'title: "SORELO' `
    -replace "title: 'VELTRIX", "title: 'SORELO" `
    -replace 'VELTRIX\.', 'SORELO.' `
    -replace "VELTRIX'", "SORELO'" `
    -replace 'VELTRIX,', 'SORELO,' `
    -replace 'VELTRIX!', 'SORELO!'

  if ($updated -ne $content) {
    Set-Content $file.FullName -Value $updated -Encoding UTF8 -NoNewline
    $count++
    Write-Host "Updated: $($file.Name)"
  }
}

Write-Host ""
Write-Host "Total files updated: $count"
