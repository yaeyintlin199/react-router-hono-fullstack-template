#!/bin/bash

# Test script for Game Store Backend API

echo "🧪 Testing Game Store Backend API..."

BASE_URL="http://localhost:8787"

# Test health endpoint
echo "📊 Testing health endpoint..."
curl -s "$BASE_URL/health" | jq .

# Test API documentation
echo "📚 Testing API documentation..."
curl -s "$BASE_URL/api/docs" | jq .

# Test user registration
echo "👤 Testing user registration..."
curl -s -X POST "$BASE_URL/api/v1/auth/register" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User"
  }' | jq .

# Test categories endpoint
echo "📂 Testing categories endpoint..."
curl -s "$BASE_URL/api/v1/storefront/categories" | jq .

# Test featured products endpoint
echo "⭐ Testing featured products endpoint..."
curl -s "$BASE_URL/api/v1/storefront/featured" | jq .

echo "✅ Basic tests completed!"
echo ""
echo "🔧 For full testing, you can:"
echo "1. Start the development server: npm run dev"
echo "2. Use Postman or similar tool to test all endpoints"
echo "3. Check the API documentation at $BASE_URL/api/docs"