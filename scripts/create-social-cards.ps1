Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$cards = @(
    @{ Id = 'bnx-1101'; Model = 'BNX-1101'; Name = 'DIGITAL BLOOD PRESSURE MONITOR'; Image = 'product-bnx-1101.png' },
    @{ Id = 'bnx-1151'; Model = 'BNX-1151'; Name = 'RECHARGEABLE BP MONITOR'; Image = 'product-bnx-1151.png' },
    @{ Id = 'pnx-1301'; Model = 'PNX-1301'; Name = 'PULSE OXIMETER'; Image = 'product-pnx-1301.png' },
    @{ Id = 'tnx-1201'; Model = 'TNX-1201'; Name = 'DIGITAL THERMOMETER'; Image = 'product-tnx-1201.png' }
)
$fontFamily = [System.Drawing.FontFamily]::new('Arial')
foreach ($card in $cards) {
    $bitmap = [System.Drawing.Bitmap]::new(1200, 630)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.Clear([System.Drawing.Color]::FromArgb(17, 19, 20))
    $red = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(150, 0, 0))
    $white = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::White)
    $muted = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(210, 215, 212))
    $graphics.FillEllipse($red, 830, -190, 540, 540)
    $graphics.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(17, 19, 20)), 900, -120, 400, 400)
    $logo = [System.Drawing.Image]::FromFile((Join-Path $root 'images/norix-logo-light.png'))
    $graphics.DrawImage($logo, 70, 58, 300, 69)
    $logo.Dispose()
    $image = [System.Drawing.Image]::FromFile((Join-Path $root "images/$($card.Image)"))
    $scale = [Math]::Min(500 / $image.Width, 490 / $image.Height)
    $w = [int]($image.Width * $scale); $h = [int]($image.Height * $scale)
    $graphics.DrawImage($image, [int](825 + (330 - $w) / 2), [int](110 + (440 - $h) / 2), $w, $h)
    $image.Dispose()
    $modelFont = [System.Drawing.Font]::new($fontFamily, 22, [System.Drawing.FontStyle]::Bold)
    $nameFont = [System.Drawing.Font]::new($fontFamily, 34, [System.Drawing.FontStyle]::Bold)
    $subFont = [System.Drawing.Font]::new($fontFamily, 17, [System.Drawing.FontStyle]::Regular)
    $graphics.DrawString($card.Model, $modelFont, $red, 74, 210)
    $graphics.DrawString($card.Name, $nameFont, $white, [System.Drawing.RectangleF]::new(70, 250, 700, 120))
    $graphics.DrawString('CLEAR PRODUCT INFORMATION', $subFont, $muted, 74, 535)
    $graphics.DrawString('NORIX.CO.IN', $subFont, $muted, 960, 565)
    $output = Join-Path $root "images/norix-social-$($card.Id).jpg"
    $bitmap.Save($output, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $modelFont.Dispose(); $nameFont.Dispose(); $subFont.Dispose()
    $red.Dispose(); $white.Dispose(); $muted.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
