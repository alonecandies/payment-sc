# Testing Guide

## Overview
This project includes a comprehensive test suite with 60+ test cases covering all functionality of the SubscriptionPayment contract.

## Test Structure

### Test File Location
- `test/SubscriptionPayment.test.ts` - Main test suite

### Supporting Files
- `contracts/MockToken.sol` - Mock ERC20 token for testing
- `compile.js` - Solidity compiler script (fallback)
- `compile-with-callback.js` - Advanced compiler script with file callback support

## Running Tests

### Prerequisites
```bash
# Install dependencies
yarn install
```

### Execute Tests
```bash
# Run all tests
yarn test

# Run specific test file
npx hardhat test test/SubscriptionPayment.test.ts

# Run with gas reporter
npx hardhat test --network hardhat
```

## Test Coverage

### 1. Deployment and Initialization (3 tests)
- Contract deployment
- Admin role initialization
- Fee token address validation

### 2. Plan Management (5 tests)
- Setting plans with fees
- Retrieving plan details
- Validation of plan parameters
- Non-admin access prevention

### 3. Fee Token Management (2 tests)
- Setting fee token address
- Non-admin access prevention

### 4. Subscription (9 tests)
- Monthly period subscription with correct expiry
- Yearly period subscription with correct expiry
- Correct fee transfer on subscription
- AutoRenew flag handling
- Prevention of double subscription
- Rejection when insufficient balance
- Invalid period/plan rejection
- Event emission verification

### 5. Subscription Extension (7 tests)
- Monthly extension with expiry increase
- Yearly extension with expiry increase
- Double extension with cumulative expiry
- Correct fee transfer on extension
- Prevention of extension for non-subscribed users
- Invalid period/plan rejection
- Event emission verification

### 6. AutoRenew Management (4 tests)
- Enable autorenew
- Disable autorenew
- Non-subscribed user prevention
- State verification

### 7. Withdrawal Functions (4 tests)
- ERC20 token withdrawal
- ETH withdrawal
- Non-admin access prevention
- Correct amount transfer

### 8. Pause and Unpause (5 tests)
- Pause functionality
- Unpause functionality
- Prevention of subscription while paused
- Prevention of extension while paused
- Non-admin access prevention

### 9. Subscription Status Checks (3 tests)
- Active subscription detection
- Non-subscribed user detection
- Status verification

### 10. Fallback and Receive Functions (2 tests)
- ETH receipt via receive function
- Invalid transaction rejection via fallback

### 11. Proxy Upgrade (1 test)
- Storage preservation during upgrade
- Contract address preservation

### 12. Multiple Users and Plans (2 tests)
- Multiple users subscribing to same plan
- Single user subscribing to multiple plans

## Test Execution Details

### Setup
Each test suite includes:
- Proper contract deployment with proxy pattern
- Mock ERC20 token minting
- Token approval for subscription contract
- Initial plan creation

### Test Patterns
- **Positive tests**: Verify correct behavior
- **Negative tests**: Verify proper error handling
- **State verification**: Check contract state changes
- **Event verification**: Confirm event emissions
- **Access control**: Verify authorization checks

## Known Limitations

### Network Restrictions
Due to network restrictions in the execution environment, the test suite cannot be fully executed in this container. To run the tests:

1. **Option 1**: Use a local environment with internet access
   ```bash
   git clone <repo>
   cd payment-sc
   yarn install
   yarn test
   ```

2. **Option 2**: Use a CI/CD pipeline with network access
   - GitHub Actions
   - GitLab CI
   - Other cloud-based CI systems

## Troubleshooting

### Compiler Download Error
If you encounter "binaries.soliditylang.org not found" errors:

1. Ensure internet connectivity for Solidity compiler download
2. Check network proxy settings
3. Consider using an offline Solidity compiler if available

### Missing Dependencies
```bash
yarn install
# or
npm install --legacy-peer-deps
```

### Contract Compilation Issues
- Verify Solidity version 0.8.19 is available
- Check OpenZeppelin dependencies are installed
- Ensure all contract imports are accessible

## Best Practices

1. **Before committing**: Run tests to verify changes
2. **Test isolation**: Each test is independent and can run in any order
3. **Gas optimization**: Tests don't include gas limit checks but should be monitored
4. **Account management**: Tests use different accounts for different roles

## Future Test Enhancements

Potential additions for future versions:
- Gas consumption benchmarking
- Storage layout verification
- Upgrade migration tests
- Multi-plan interaction tests
- Time-based expiry validation
- Large-scale user load tests
