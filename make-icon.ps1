# make-icon.ps1 — фирменная иконка «Пуфик и его друзья 3D» (1024×1024)
# Рисует мятного котика Пуфика на закатно-лавандовом градиенте со звёздочками.
# Запуск: powershell -ExecutionPolicy Bypass -File make-icon.ps1
Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap($size, $size)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

function Get-Color([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }
function New-Point([float]$x, [float]$y) { New-Object System.Drawing.PointF($x, $y) }

# ---------- Фон: сочный градиент небо -> лаванда -> закат ----------
$rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
$bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    $rect, (Get-Color '#54a0ff'), (Get-Color '#ff6bcb'), 60)
$cb = New-Object System.Drawing.Drawing2D.ColorBlend
$cb.Positions = @([float]0.0, [float]0.55, [float]1.0)
$cb.Colors = @((Get-Color '#54a0ff'), (Get-Color '#7c5cff'), (Get-Color '#ff6bcb'))
$bg.InterpolationColors = $cb
$g.FillRectangle($bg, $rect)

# ---------- Мягкое сияние по центру ----------
$glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$glowPath.AddEllipse(162, 212, 700, 700)
$glow = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
$glow.CenterColor = [System.Drawing.Color]::FromArgb(75, 255, 255, 255)
$glow.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 255, 255, 255))
$g.FillPath($glow, $glowPath)

# ---------- Золотые звёздочки-искорки (рисуются в самом конце, поверх всего) ----------
function Add-Star($cx, $cy, $outer, $inner) {
    $pts = New-Object 'System.Drawing.PointF[]' 10
    for ($i = 0; $i -lt 10; $i++) {
        $r = $inner
        if ($i % 2 -eq 0) { $r = $outer }
        $ang = -[Math]::PI / 2 + $i * [Math]::PI / 5
        $pts[$i] = New-Point ($cx + [Math]::Cos($ang) * $r) ($cy + [Math]::Sin($ang) * $r)
    }
    $starBrush = New-Object System.Drawing.SolidBrush((Get-Color '#ffd76a'))
    $g.FillPolygon($starBrush, [System.Drawing.PointF[]]$pts)
    $starBrush.Dispose()
}

# ---------- Ушки (треугольные, за мордочкой) ----------
$headColor = Get-Color '#9be8d8'
$earBrush  = New-Object System.Drawing.SolidBrush($headColor)
$innerBrush = New-Object System.Drawing.SolidBrush((Get-Color '#ffb3c1'))

$earL = [System.Drawing.PointF[]]@(
    (New-Point 252 415), (New-Point 332 196), (New-Point 462 338))
$earR = [System.Drawing.PointF[]]@(
    (New-Point 772 415), (New-Point 692 196), (New-Point 562 338))
$g.FillPolygon($earBrush, $earL)
$g.FillPolygon($earBrush, $earR)

# нежно-розовые серединки ушей (уменьшены к центру треугольника)
function Inner-Ear($tri) {
    $cx = ([float]$tri[0].X + [float]$tri[1].X + [float]$tri[2].X) / 3
    $cy = ([float]$tri[0].Y + [float]$tri[1].Y + [float]$tri[2].Y) / 3
    $pts = New-Object 'System.Drawing.PointF[]' 3
    for ($i = 0; $i -lt 3; $i++) {
        $x = [float]$cx + ([float]$tri[$i].X - $cx) * 0.52
        $y = [float]$cy + ([float]$tri[$i].Y - $cy) * 0.52
        $pts[$i] = New-Point $x $y
    }
    $g.FillPolygon($innerBrush, [System.Drawing.PointF[]]$pts)
}
Inner-Ear $earL
Inner-Ear $earR

# ---------- Мордочка: мягкая тень, затем голова ----------
$shadow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(45, 40, 30, 80))
$g.FillEllipse($shadow, 222, 336, 620, 560)
$headBrush = New-Object System.Drawing.SolidBrush($headColor)
$g.FillEllipse($headBrush, 202, 306, 620, 560)

# ---------- Пушистые кремовые щёчки и хохолок ----------
$cream = New-Object System.Drawing.SolidBrush((Get-Color '#fff6e8'))
# щёчки слева и справа (симметрично: x' = 1024 - x)
foreach ($c in @(
    @(232, 648, 72), @(268, 742, 62), @(336, 812, 52)
)) {
    $g.FillEllipse($cream, ($c[0] - $c[2]), ($c[1] - $c[2]), ($c[2] * 2), ($c[2] * 2))
    $g.FillEllipse($cream, (1024 - $c[0] - $c[2]), ($c[1] - $c[2]), ($c[2] * 2), ($c[2] * 2))
}
# хохолок на макушке
$g.FillEllipse($cream, 452, 248, 120, 110)
$g.FillEllipse($cream, 396, 282, 88, 80)
$g.FillEllipse($cream, 540, 282, 88, 80)

# ---------- Глазки: большие, добрые, с бликами ----------
$eyeBrush = New-Object System.Drawing.SolidBrush((Get-Color '#2f2f3f'))
$g.FillEllipse($eyeBrush, 358, 500, 86, 106)
$g.FillEllipse($eyeBrush, 580, 500, 86, 106)
$white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
$g.FillEllipse($white, 376, 520, 34, 34)
$g.FillEllipse($white, 614, 520, 34, 34)
$g.FillEllipse($white, 414, 570, 16, 16)
$g.FillEllipse($white, 594, 570, 16, 16)

# ---------- Румянец (ярко-розовый, чуть ниже глазок) ----------
$blush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(130, 255, 110, 155))
$g.FillEllipse($blush, 300, 644, 86, 48)
$g.FillEllipse($blush, 638, 644, 86, 48)

# ---------- Розовый носик ----------
$g.FillPolygon((New-Object System.Drawing.SolidBrush((Get-Color '#ff8fa3'))),
    [System.Drawing.PointF[]]@(
        (New-Point 484 644), (New-Point 540 644), (New-Point 512 678)))

# ---------- Широкая счастливая улыбка ----------
$smilePen = New-Object System.Drawing.Pen((Get-Color '#2f2f3f'), 13)
$smilePen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$smilePen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$g.DrawArc($smilePen, 422, 610, 180, 130, 25, 130)

# ---------- Звёздочки поверх мордочки (в безопасной зоне ~18% от краёв) ----------
Add-Star 250 240 36 15
Add-Star 795 265 30 13
Add-Star 222 782 32 14
Add-Star 812 762 27 12

# ---------- Сохранение ----------
$out = Join-Path $PSScriptRoot 'icon.png'
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $bmp.Dispose()
Write-Output ('Icon saved: ' + $out)