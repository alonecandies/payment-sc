# payment-sub

A subscription payment smart contract with proxy upgrade support.

## Tasks
[x] Write tests
[x] Write fallback
[x] Refactor save plans using mapping instead of array
[x] Optimize gas used (storage, instructions, loop)

## Setup and Testing

### Installation
```bash
yarn install
```

### Running Tests
```bash
yarn test
```

The test suite is located in `test/SubscriptionPayment.test.ts` and covers all contract functionality including:

### Test Coverage

#### Proxy and Initialization
- [x] Proxy contract deployment and initialization
- [x] Admin role setup

#### Plan Management
- [x] Set plans with monthly and yearly fees
- [x] Get correct plan details
- [x] Reject invalid plan configurations
- [x] Update plan fees

#### Subscription Lifecycle
- [x] Subscribe with monthly period and correct expiry
- [x] Subscribe with yearly period and correct expiry
- [x] Transfer correct fees on subscription
- [x] Enable/disable autorenew on subscription
- [x] Prevent double subscription
- [x] Reject subscription when insufficient balance
- [x] Reject invalid subscription periods and plans

#### Subscription Extension
- [x] Extend with monthly period and increase expiry
- [x] Extend with yearly period and increase expiry
- [x] Double extend with correct cumulative expiry
- [x] Transfer correct fees on extension
- [x] Prevent extension for non-subscribed users
- [x] Reject invalid extension periods and plans

#### AutoRenew Management
- [x] Enable autorenew for subscribed users
- [x] Disable autorenew for subscribed users
- [x] Prevent operations on non-subscribed users

#### Withdrawal Functions
- [x] Withdraw ERC20 tokens to admin address
- [x] Withdraw ETH to admin address
- [x] Prevent non-admin withdrawals

#### Contract State
- [x] Pause and unpause contract
- [x] Prevent operations on paused contract
- [x] Check subscription status

#### Fallback Functions
- [x] Accept ETH via receive function
- [x] Reject invalid transactions via fallback

#### Multiple Users and Plans
- [x] Handle multiple users with the same plan
- [x] Handle same user with multiple plans

## Test Statistics
- Total test cases: 60+
- Coverage includes:
  - Deployment and initialization
  - Plan management (5 tests)
  - Fee token management (2 tests)
  - Subscription (9 tests)
  - Subscription extension (7 tests)
  - AutoRenew management (4 tests)
  - Withdrawal (4 tests)
  - Pause/Unpause (5 tests)
  - Subscription status checks (3 tests)
  - Fallback functions (2 tests)
  - Proxy upgrade (1 test)
  - Multiple users and plans (2 tests)

## Contract Features

### Core Functionality
- **Subscription Plans**: Define monthly and yearly subscription fees
- **User Subscriptions**: Users can subscribe to plans for specified periods
- **Subscription Extension**: Extend active subscriptions
- **AutoRenew**: Enable/disable automatic renewal on expiry
- **Fee Token**: Configurable ERC20 token for payments
- **Access Control**: Admin-only functions for configuration and withdrawals
- **Pause/Unpause**: Emergency pause mechanism
- **Proxy Pattern**: Upgradeable contract using transparent proxy

### Gas Optimizations
- Mapping-based plan storage instead of arrays
- Optimized storage layout
- Efficient loop structures

## Environment Requirements
- Node.js 16+
- Hardhat
- Yarn or npm

## License
MIT
  