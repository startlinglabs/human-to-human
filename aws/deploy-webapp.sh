#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
STACK_NAME="${STACK_NAME:-human-to-human-webapp}"
PROJECT_NAME="${PROJECT_NAME:-human-to-human}"
AWS_REGION="${AWS_REGION:-us-east-1}"
TEMPLATE="${ROOT}/aws/webapp.yaml"
WEBAPP_DIR="${ROOT}/webapp"

cd "${ROOT}"

echo "Building webapp..."
npm run webapp

echo "Deploying CloudFormation stack: ${STACK_NAME}"
aws cloudformation deploy \
  --stack-name "${STACK_NAME}" \
  --template-file "${TEMPLATE}" \
  --parameter-overrides "ProjectName=${PROJECT_NAME}" \
  --region "${AWS_REGION}" \
  --no-fail-on-empty-changeset

BUCKET_NAME="$(aws cloudformation describe-stacks \
  --stack-name "${STACK_NAME}" \
  --region "${AWS_REGION}" \
  --query "Stacks[0].Outputs[?OutputKey=='BucketName'].OutputValue" \
  --output text)"

DISTRIBUTION_ID="$(aws cloudformation describe-stacks \
  --stack-name "${STACK_NAME}" \
  --region "${AWS_REGION}" \
  --query "Stacks[0].Outputs[?OutputKey=='DistributionId'].OutputValue" \
  --output text)"

WEBSITE_URL="$(aws cloudformation describe-stacks \
  --stack-name "${STACK_NAME}" \
  --region "${AWS_REGION}" \
  --query "Stacks[0].Outputs[?OutputKey=='WebsiteURL'].OutputValue" \
  --output text)"

echo "Syncing webapp assets to s3://${BUCKET_NAME}"
aws s3 sync "${WEBAPP_DIR}/" "s3://${BUCKET_NAME}/" \
  --delete \
  --cache-control "public,max-age=300" \
  --exclude "index.html"

aws s3 cp "${WEBAPP_DIR}/index.html" "s3://${BUCKET_NAME}/index.html" \
  --cache-control "no-cache,no-store,must-revalidate"

echo "Invalidating CloudFront cache: ${DISTRIBUTION_ID}"
aws cloudfront create-invalidation \
  --distribution-id "${DISTRIBUTION_ID}" \
  --paths "/*" \
  --query 'Invalidation.Id' \
  --output text

echo "Deployed: ${WEBSITE_URL}"
