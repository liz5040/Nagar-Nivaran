
param(
    [Parameter(Mandatory = $true)]
    [string]$Source = "C:\Nagar Nivaran\cv-service\Pothole.v1-raw.yolov11",

    [Parameter(Mandatory = $true)]
    [string]$Destination = "C:\Nagar Nivaran\cv-service\datasets"
)

# Calculate SHA256 hash to compare files
function Get-Hash([string]$Path) {
    if (Test-Path -LiteralPath $Path -PathType Leaf) {
        return (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash
    }

    return $null
}

# Check source folder
if (-not (Test-Path -LiteralPath $Source -PathType Container)) {
    Write-Error "Source folder does not exist: $Source"
    exit 1
}

# Check destination folder
if (-not (Test-Path -LiteralPath $Destination -PathType Container)) {
    Write-Error "Destination folder does not exist: $Destination"
    exit 1
}

# Dataset splits
$Splits = @('train', 'valid', 'test')

$Copied = 0
$Skipped = 0
$Errors = 0

foreach ($split in $Splits) {

    Write-Host "`nProcessing $split dataset..." -ForegroundColor Cyan

    # Source folders
    $srcImgDir = Join-Path $Source "$split\images"
    $srcLblDir = Join-Path $Source "$split\labels"

    # Destination folders
    $dstImgDir = Join-Path $Destination "$split\images"
    $dstLblDir = Join-Path $Destination "$split\labels"

    # Create destination subfolders if they do not exist
    foreach ($folder in @($dstImgDir, $dstLblDir)) {
        if (-not (Test-Path -LiteralPath $folder -PathType Container)) {
            New-Item -ItemType Directory -Path $folder -Force |
                Out-Null
        }
    }

    # Verify source image folder
    if (-not (Test-Path -LiteralPath $srcImgDir -PathType Container)) {
        Write-Warning "Source images folder missing: $srcImgDir"
        $Errors++
        continue
    }

    # Verify source label folder
    if (-not (Test-Path -LiteralPath $srcLblDir -PathType Container)) {
        Write-Warning "Source labels folder missing: $srcLblDir"
        $Errors++
        continue
    }

    # Get JPG, JPEG and PNG images
    $imageFiles = Get-ChildItem -LiteralPath $srcImgDir -File |
        Where-Object {
            $_.Extension -in '.jpg', '.jpeg', '.png'
        }

    Write-Host "Found $($imageFiles.Count) images in $split."

    foreach ($img in $imageFiles) {

        # Corresponding YOLO label filename
        $labelName = [System.IO.Path]::ChangeExtension(
            $img.Name,
            '.txt'
        )

        $srcLabelPath = Join-Path $srcLblDir $labelName

        # Check whether label exists
        if (-not (Test-Path -LiteralPath $srcLabelPath -PathType Leaf)) {
            Write-Warning "Label missing for image: $($img.Name)"
            $Errors++
            continue
        }

        # Destination file paths
        $dstImgPath = Join-Path $dstImgDir $img.Name
        $dstLblPath = Join-Path $dstLblDir $labelName

        $copyNeeded = $true

        # Skip only when both destination files are identical
        if (
            (Test-Path -LiteralPath $dstImgPath -PathType Leaf) -and
            (Test-Path -LiteralPath $dstLblPath -PathType Leaf)
        ) {
            $srcImageHash = Get-Hash $img.FullName
            $dstImageHash = Get-Hash $dstImgPath

            $srcLabelHash = Get-Hash $srcLabelPath
            $dstLabelHash = Get-Hash $dstLblPath

            if (
                ($srcImageHash -eq $dstImageHash) -and
                ($srcLabelHash -eq $dstLabelHash)
            ) {
                $copyNeeded = $false
                $Skipped++

                Write-Host "Skipped identical files: $($img.Name)"
            }
        }

        # Copy image and label
        if ($copyNeeded) {
            try {
                Copy-Item `
                    -LiteralPath $img.FullName `
                    -Destination $dstImgPath `
                    -Force `
                    -ErrorAction Stop

                Copy-Item `
                    -LiteralPath $srcLabelPath `
                    -Destination $dstLblPath `
                    -Force `
                    -ErrorAction Stop

                Write-Host "Copied: $($img.Name) and $labelName"
                $Copied++
            }
            catch {
                Write-Warning "Failed to copy $($img.Name): $($_.Exception.Message)"
                $Errors++
            }
        }
    }
}

# Display final summary
Write-Host "`n========== SYNC SUMMARY ==========" -ForegroundColor Cyan
Write-Host "Copied files: $Copied"
Write-Host "Skipped identical files: $Skipped"
Write-Host "Errors: $Errors"
Write-Host "==================================" -ForegroundColor Cyan
