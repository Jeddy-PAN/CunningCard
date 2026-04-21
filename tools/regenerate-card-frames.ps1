Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"

$assetsDir = "C:\Apps\CunningCard\apps\web\src\assets\game\cards"
$width = 864
$height = 1216
$cornerRadius = 44
$innerMargin = 26

function New-RoundedRectPath {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $diameter = $Radius * 2
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Color {
  param([int]$A, [int]$R, [int]$G, [int]$B)
  return [System.Drawing.Color]::FromArgb($A, $R, $G, $B)
}

function Save-CardFrame {
  param(
    [string]$FileName,
    [System.Drawing.Color]$OuterStroke,
    [System.Drawing.Color]$InnerGlow,
    [System.Drawing.Color]$ShadowColor
  )

  $bitmap = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::Transparent)

  [float]$shadowWidth = $width - 68
  [float]$shadowHeight = $height - 72
  [float]$cardWidth = $width - 36
  [float]$cardHeight = $height - 36
  [float]$innerWidth = $cardWidth - ($innerMargin * 2)
  [float]$innerHeight = $cardHeight - ($innerMargin * 2)

  $shadowRect = New-Object System.Drawing.RectangleF(32.0, 44.0, $shadowWidth, $shadowHeight)
  $cardRect = New-Object System.Drawing.RectangleF(18.0, 18.0, $cardWidth, $cardHeight)
  $innerRect = New-Object System.Drawing.RectangleF(($cardRect.X + $innerMargin), ($cardRect.Y + $innerMargin), $innerWidth, $innerHeight)

  $shadowPath = New-RoundedRectPath -X $shadowRect.X -Y $shadowRect.Y -Width $shadowRect.Width -Height $shadowRect.Height -Radius ($cornerRadius + 2)
  $cardPath = New-RoundedRectPath -X $cardRect.X -Y $cardRect.Y -Width $cardRect.Width -Height $cardRect.Height -Radius $cornerRadius
  $innerPath = New-RoundedRectPath -X $innerRect.X -Y $innerRect.Y -Width $innerRect.Width -Height $innerRect.Height -Radius ($cornerRadius - 14)

  $shadowBrush = New-Object System.Drawing.SolidBrush($ShadowColor)
  $graphics.FillPath($shadowBrush, $shadowPath)

  $faceBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF($cardRect.X, $cardRect.Y)),
    (New-Object System.Drawing.PointF($cardRect.Right, $cardRect.Bottom)),
    (New-Color 255 252 251 248),
    (New-Color 255 236 233 226)
  )
  $graphics.FillPath($faceBrush, $cardPath)

  $innerBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($innerPath)
  $innerBrush.CenterColor = $InnerGlow
  $innerBrush.SurroundColors = @((New-Color 110 255 255 255))
  $graphics.FillPath($innerBrush, $innerPath)

  $outerPen = New-Object System.Drawing.Pen($OuterStroke, 6)
  $innerPen = New-Object System.Drawing.Pen((New-Color 130 255 255 255), 2)
  $graphics.DrawPath($outerPen, $cardPath)
  $graphics.DrawPath($innerPen, $innerPath)

  [float]$glossX = $cardRect.X + 34
  [float]$glossY = $cardRect.Y + 30
  [float]$glossWidth = $cardRect.Width - 68
  [float]$glossHeight = 180
  $glossRect = New-Object System.Drawing.RectangleF($glossX, $glossY, $glossWidth, $glossHeight)
  $glossPath = New-RoundedRectPath -X $glossRect.X -Y $glossRect.Y -Width $glossRect.Width -Height $glossRect.Height -Radius 28
  $glossBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.PointF($glossRect.X, $glossRect.Y)),
    (New-Object System.Drawing.PointF($glossRect.X, $glossRect.Bottom)),
    (New-Color 105 255 255 255),
    (New-Color 0 255 255 255)
  )
  $graphics.FillPath($glossBrush, $glossPath)

  $outputPath = Join-Path $assetsDir $FileName
  $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)

  $glossBrush.Dispose()
  $innerPen.Dispose()
  $outerPen.Dispose()
  $innerBrush.Dispose()
  $faceBrush.Dispose()
  $shadowBrush.Dispose()
  $glossPath.Dispose()
  $innerPath.Dispose()
  $cardPath.Dispose()
  $shadowPath.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}

Save-CardFrame `
  -FileName "card_frame_front.png" `
  -OuterStroke (New-Color 255 198 188 166) `
  -InnerGlow (New-Color 255 255 255 255) `
  -ShadowColor (New-Color 60 12 18 22)

Save-CardFrame `
  -FileName "card_frame_front_selected.png" `
  -OuterStroke (New-Color 255 214 178 84) `
  -InnerGlow (New-Color 255 255 249 230) `
  -ShadowColor (New-Color 95 128 91 14)

Save-CardFrame `
  -FileName "card_frame_front_locked.png" `
  -OuterStroke (New-Color 255 92 154 107) `
  -InnerGlow (New-Color 255 243 255 247) `
  -ShadowColor (New-Color 90 23 78 48)
