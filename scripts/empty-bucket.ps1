<#
.SYNOPSIS
  Deletes every object version and delete marker of an S3 bucket, so that
  terraform destroy can remove it (awscc_s3_bucket has no force_destroy).
.EXAMPLE
  ./scripts/empty-bucket.ps1 -Bucket phonehub-dev-logs-1a2b3c4d
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$Bucket
)

$ErrorActionPreference = 'Stop'
$deleted = 0

while ($true) {
    # One page of at most 1000 versions and delete markers (the delete-objects limit).
    $json = aws s3api list-object-versions --bucket $Bucket --no-paginate --max-keys 1000 `
        --query '{Objects: [Versions, DeleteMarkers][][].{Key: Key, VersionId: VersionId}}' --output json
    if ($LASTEXITCODE -ne 0) { throw "Cannot list $Bucket" }

    $page = ($json -join "`n") | ConvertFrom-Json
    if (-not $page.Objects -or $page.Objects.Count -eq 0) { break }

    # Passed as a file: PowerShell 5.1 strips the double quotes of JSON arguments.
    $file = Join-Path $env:TEMP "empty-bucket-$PID.json"
    [System.IO.File]::WriteAllText($file, ($json -join "`n"))   # UTF-8 without BOM
    aws s3api delete-objects --bucket $Bucket --delete "file://$file" --output text --query 'length(Deleted)'
    if ($LASTEXITCODE -ne 0) { throw "Delete failed on $Bucket" }
    Remove-Item $file

    $deleted += $page.Objects.Count
}

Write-Output "$Bucket is empty ($deleted versions and delete markers removed)."
