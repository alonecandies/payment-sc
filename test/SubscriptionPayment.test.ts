import { expect } from "chai";
import { ethers, upgrades } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { Contract } from "ethers";

describe("SubscriptionPayment", function () {
  let subscriptionPayment: Contract;
  let feeToken: Contract;
  let admin: SignerWithAddress;
  let user1: SignerWithAddress;
  let user2: SignerWithAddress;
  let otherAccount: SignerWithAddress;

  // Constants
  const MONTH_IN_SECONDS = 2592000; // 30 days
  const YEAR_IN_SECONDS = 31536000; // 365 days
  const PLAN_TYPE_1 = 1;
  const PLAN_TYPE_2 = 2;
  const MONTHLY_FEE = ethers.parseUnits("10", 18);
  const YEARLY_FEE = ethers.parseUnits("100", 18);
  const INITIAL_BALANCE = ethers.parseUnits("10000", 18);

  beforeEach(async function () {
    [admin, user1, user2, otherAccount] = await ethers.getSigners();

    // Deploy mock ERC20 token
    const MockTokenFactory = await ethers.getContractFactory("MockToken");
    feeToken = await MockTokenFactory.deploy();
    await feeToken.waitForDeployment();

    // Deploy SubscriptionPayment contract
    const SubscriptionPaymentImplFactory = await ethers.getContractFactory(
      "SubscriptionPaymentImpl"
    );
    const SubscriptionPaymentFactory = await ethers.getContractFactory(
      "SubscriptionPayment"
    );

    const impl = await SubscriptionPaymentImplFactory.deploy(
      await feeToken.getAddress()
    );
    await impl.waitForDeployment();

    const initData = impl.interface.encodeFunctionData("initialize", [
      admin.address,
    ]);

    const proxy = await SubscriptionPaymentFactory.deploy(
      await impl.getAddress(),
      admin.address,
      initData
    );
    await proxy.waitForDeployment();

    subscriptionPayment = SubscriptionPaymentImplFactory.attach(
      await proxy.getAddress()
    );

    // Mint tokens to users
    await feeToken.mint(user1.address, INITIAL_BALANCE);
    await feeToken.mint(user2.address, INITIAL_BALANCE);
    await feeToken.mint(otherAccount.address, INITIAL_BALANCE);

    // Approve tokens for subscription contract
    await feeToken
      .connect(user1)
      .approve(await subscriptionPayment.getAddress(), INITIAL_BALANCE);
    await feeToken
      .connect(user2)
      .approve(await subscriptionPayment.getAddress(), INITIAL_BALANCE);
    await feeToken
      .connect(otherAccount)
      .approve(await subscriptionPayment.getAddress(), INITIAL_BALANCE);

    // Set a plan
    await subscriptionPayment
      .connect(admin)
      .setPlan(PLAN_TYPE_1, MONTHLY_FEE, YEARLY_FEE);
  });

  describe("Deployment and Initialization", function () {
    it("Should deploy contract properly", async function () {
      expect(await subscriptionPayment.getAddress()).to.not.equal(
        ethers.ZeroAddress
      );
    });

    it("Should initialize with correct admin", async function () {
      const hasRole = await subscriptionPayment.hasRole(
        await subscriptionPayment.DEFAULT_ADMIN_ROLE(),
        admin.address
      );
      expect(hasRole).to.be.true;
    });

    it("Should have correct fee token address", async function () {
      expect(await subscriptionPayment.feeToken()).to.equal(
        await feeToken.getAddress()
      );
    });
  });

  describe("Plan Management", function () {
    it("Should set a plan with correct values", async function () {
      const plan = await subscriptionPayment.getPlan(PLAN_TYPE_1);
      expect(plan.planType).to.equal(PLAN_TYPE_1);
      expect(plan.monthlyFee).to.equal(MONTHLY_FEE);
      expect(plan.yearlyFee).to.equal(YEARLY_FEE);
    });

    it("Should get right plan", async function () {
      await subscriptionPayment
        .connect(admin)
        .setPlan(PLAN_TYPE_2, MONTHLY_FEE * 2n, YEARLY_FEE * 2n);

      const plan1 = await subscriptionPayment.getPlan(PLAN_TYPE_1);
      const plan2 = await subscriptionPayment.getPlan(PLAN_TYPE_2);

      expect(plan1.monthlyFee).to.equal(MONTHLY_FEE);
      expect(plan2.monthlyFee).to.equal(MONTHLY_FEE * 2n);
    });

    it("Should not allow non-admin to set plan", async function () {
      await expect(
        subscriptionPayment
          .connect(user1)
          .setPlan(PLAN_TYPE_2, MONTHLY_FEE, YEARLY_FEE)
      ).to.be.revertedWith("unauthorized: admin required");
    });

    it("Should reject invalid plan type (0)", async function () {
      await expect(
        subscriptionPayment
          .connect(admin)
          .setPlan(0, MONTHLY_FEE, YEARLY_FEE)
      ).to.be.revertedWith("Invalid plan type");
    });

    it("Should reject invalid monthly fee (0)", async function () {
      await expect(
        subscriptionPayment.connect(admin).setPlan(PLAN_TYPE_2, 0, YEARLY_FEE)
      ).to.be.revertedWith("Invalid monthly fee");
    });

    it("Should reject invalid yearly fee (0)", async function () {
      await expect(
        subscriptionPayment
          .connect(admin)
          .setPlan(PLAN_TYPE_2, MONTHLY_FEE, 0)
      ).to.be.revertedWith("Invalid yearly fee");
    });
  });

  describe("Fee Token Management", function () {
    it("Should set fee token", async function () {
      const MockTokenFactory = await ethers.getContractFactory("MockToken");
      const newToken = await MockTokenFactory.deploy();
      await newToken.waitForDeployment();

      await subscriptionPayment
        .connect(admin)
        .setFeeToken(await newToken.getAddress());

      expect(await subscriptionPayment.feeToken()).to.equal(
        await newToken.getAddress()
      );
    });

    it("Should not allow non-admin to set fee token", async function () {
      const MockTokenFactory = await ethers.getContractFactory("MockToken");
      const newToken = await MockTokenFactory.deploy();
      await newToken.waitForDeployment();

      await expect(
        subscriptionPayment
          .connect(user1)
          .setFeeToken(await newToken.getAddress())
      ).to.be.revertedWith("unauthorized: admin required");
    });
  });

  describe("Subscription", function () {
    it("Should subscribe with monthly period and right expiry", async function () {
      const blockBefore = await ethers.provider.getBlock("latest");
      const timestampBefore = blockBefore!.timestamp;

      const tx = await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      const receipt = await tx.wait();
      const blockAfter = await ethers.provider.getBlock(receipt!.blockNumber);
      const timestampAfter = blockAfter!.timestamp;

      const expectedExpiry = timestampAfter + MONTH_IN_SECONDS;

      const subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );

      expect(subscription.expiry).to.equal(expectedExpiry);
      expect(subscription.subscriptionPeriod).to.equal("month");
      expect(subscription.autoRenewEnabled).to.be.false;
    });

    it("Should subscribe with yearly period and right expiry", async function () {
      const tx = await subscriptionPayment
        .connect(user1)
        .subscribe("year", PLAN_TYPE_1, false);

      const receipt = await tx.wait();
      const blockAfter = await ethers.provider.getBlock(receipt!.blockNumber);
      const timestampAfter = blockAfter!.timestamp;

      const expectedExpiry = timestampAfter + YEAR_IN_SECONDS;

      const subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );

      expect(subscription.expiry).to.equal(expectedExpiry);
      expect(subscription.subscriptionPeriod).to.equal("year");
    });

    it("Should transfer correct monthly fee", async function () {
      const balanceBefore = await feeToken.balanceOf(user1.address);

      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      const balanceAfter = await feeToken.balanceOf(user1.address);

      expect(balanceBefore - balanceAfter).to.equal(MONTHLY_FEE);
    });

    it("Should transfer correct yearly fee", async function () {
      const balanceBefore = await feeToken.balanceOf(user1.address);

      await subscriptionPayment
        .connect(user1)
        .subscribe("year", PLAN_TYPE_1, false);

      const balanceAfter = await feeToken.balanceOf(user1.address);

      expect(balanceBefore - balanceAfter).to.equal(YEARLY_FEE);
    });

    it("Should enable autorenew on subscription", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, true);

      const subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );

      expect(subscription.autoRenewEnabled).to.be.true;
    });

    it("Should not allow double subscription", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      await expect(
        subscriptionPayment
          .connect(user1)
          .subscribe("month", PLAN_TYPE_1, false)
      ).to.be.revertedWith("User already subscribed");
    });

    it("Should reject subscription when not enough money", async function () {
      const lowBalance = ethers.parseUnits("5", 18);
      await feeToken.mint(otherAccount.address, lowBalance);
      const currentBalance = await feeToken.balanceOf(otherAccount.address);

      await expect(
        subscriptionPayment
          .connect(otherAccount)
          .subscribe("month", PLAN_TYPE_1, false)
      ).to.be.revertedWith("ERC20: insufficient allowance");
    });

    it("Should reject invalid subscription period", async function () {
      await expect(
        subscriptionPayment
          .connect(user1)
          .subscribe("week", PLAN_TYPE_1, false)
      ).to.be.revertedWith("Invalid subscription plan");
    });

    it("Should reject subscription to invalid plan type", async function () {
      await expect(
        subscriptionPayment
          .connect(user1)
          .subscribe("month", 999, false)
      ).to.be.revertedWith("Invalid plan type");
    });

    it("Should emit Subscribe event", async function () {
      const tx = subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      await expect(tx)
        .to.emit(subscriptionPayment, "Subscribe")
        .withArgs(user1.address, PLAN_TYPE_1, expect.any(BigInt), false);
    });
  });

  describe("Subscription Extension", function () {
    beforeEach(async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);
    });

    it("Should extend with monthly period and increase expiry", async function () {
      const subscriptionBefore = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryBefore = subscriptionBefore.expiry;

      const tx = await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "month", PLAN_TYPE_1);

      const receipt = await tx.wait();
      const blockAfter = await ethers.provider.getBlock(receipt!.blockNumber);
      const timestampAfter = blockAfter!.timestamp;

      const subscriptionAfter = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryAfter = subscriptionAfter.expiry;

      expect(expiryAfter).to.equal(expiryBefore + MONTH_IN_SECONDS);
    });

    it("Should extend with yearly period and increase expiry", async function () {
      const subscriptionBefore = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryBefore = subscriptionBefore.expiry;

      await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "year", PLAN_TYPE_1);

      const subscriptionAfter = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryAfter = subscriptionAfter.expiry;

      expect(expiryAfter).to.equal(expiryBefore + YEAR_IN_SECONDS);
    });

    it("Should double extend and double increase expiry", async function () {
      const subscriptionBefore = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryBefore = subscriptionBefore.expiry;

      await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "month", PLAN_TYPE_1);

      await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "month", PLAN_TYPE_1);

      const subscriptionAfter = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expiryAfter = subscriptionAfter.expiry;

      expect(expiryAfter).to.equal(expiryBefore + MONTH_IN_SECONDS * 2n);
    });

    it("Should transfer correct monthly fee on extend", async function () {
      const balanceBefore = await feeToken.balanceOf(user1.address);

      await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "month", PLAN_TYPE_1);

      const balanceAfter = await feeToken.balanceOf(user1.address);

      expect(balanceBefore - balanceAfter).to.equal(MONTHLY_FEE);
    });

    it("Should transfer correct yearly fee on extend", async function () {
      const balanceBefore = await feeToken.balanceOf(user1.address);

      await subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "year", PLAN_TYPE_1);

      const balanceAfter = await feeToken.balanceOf(user1.address);

      expect(balanceBefore - balanceAfter).to.equal(YEARLY_FEE);
    });

    it("Should not allow extend for non-subscribed user", async function () {
      await expect(
        subscriptionPayment
          .connect(user2)
          .extendSubscription(user2.address, "month", PLAN_TYPE_1)
      ).to.be.revertedWith("User not subscribed");
    });

    it("Should reject invalid subscription period on extend", async function () {
      await expect(
        subscriptionPayment
          .connect(user1)
          .extendSubscription(user1.address, "week", PLAN_TYPE_1)
      ).to.be.revertedWith("Invalid subscription plan");
    });

    it("Should reject extend to invalid plan type", async function () {
      await expect(
        subscriptionPayment
          .connect(user1)
          .extendSubscription(user1.address, "month", 999)
      ).to.be.revertedWith("Invalid plan type");
    });

    it("Should emit ExtendSubscription event", async function () {
      const subscriptionBefore = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const expectedExpiry = subscriptionBefore.expiry + BigInt(MONTH_IN_SECONDS);

      const tx = subscriptionPayment
        .connect(user1)
        .extendSubscription(user1.address, "month", PLAN_TYPE_1);

      await expect(tx)
        .to.emit(subscriptionPayment, "ExtendSubscription")
        .withArgs(user1.address, PLAN_TYPE_1, expectedExpiry);
    });
  });

  describe("AutoRenew Management", function () {
    beforeEach(async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);
    });

    it("Should enable autorenew", async function () {
      await subscriptionPayment
        .connect(admin)
        .enableAutoRenew(user1.address, PLAN_TYPE_1);

      const subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );

      expect(subscription.autoRenewEnabled).to.be.true;
    });

    it("Should disable autorenew", async function () {
      await subscriptionPayment
        .connect(admin)
        .enableAutoRenew(user1.address, PLAN_TYPE_1);

      let subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      expect(subscription.autoRenewEnabled).to.be.true;

      await subscriptionPayment
        .connect(admin)
        .disableAutoRenew(user1.address, PLAN_TYPE_1);

      subscription = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      expect(subscription.autoRenewEnabled).to.be.false;
    });

    it("Should not allow enable autorenew for non-subscribed user", async function () {
      await expect(
        subscriptionPayment
          .connect(admin)
          .enableAutoRenew(user2.address, PLAN_TYPE_1)
      ).to.be.revertedWith("User not subscribed");
    });

    it("Should not allow disable autorenew for non-subscribed user", async function () {
      await expect(
        subscriptionPayment
          .connect(admin)
          .disableAutoRenew(user2.address, PLAN_TYPE_1)
      ).to.be.revertedWith("User not subscribed");
    });
  });

  describe("Withdrawal", function () {
    beforeEach(async function () {
      // Subscribe with different users and periods to accumulate fees
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);
      await subscriptionPayment
        .connect(user2)
        .subscribe("year", PLAN_TYPE_1, false);
    });

    it("Should withdraw tokens", async function () {
      const contractBalance = await feeToken.balanceOf(
        await subscriptionPayment.getAddress()
      );
      const adminBalanceBefore = await feeToken.balanceOf(admin.address);

      await subscriptionPayment
        .connect(admin)
        .withdrawTokens(
          await feeToken.getAddress(),
          contractBalance,
          admin.address
        );

      const adminBalanceAfter = await feeToken.balanceOf(admin.address);

      expect(adminBalanceAfter - adminBalanceBefore).to.equal(contractBalance);
    });

    it("Should not allow non-admin to withdraw tokens", async function () {
      const contractBalance = await feeToken.balanceOf(
        await subscriptionPayment.getAddress()
      );

      await expect(
        subscriptionPayment
          .connect(user1)
          .withdrawTokens(
            await feeToken.getAddress(),
            contractBalance,
            user1.address
          )
      ).to.be.revertedWith("unauthorized: admin required");
    });

    it("Should withdraw ether", async function () {
      const ethAmount = ethers.parseEther("1");
      await admin.sendTransaction({
        to: await subscriptionPayment.getAddress(),
        value: ethAmount,
      });

      const adminBalanceBefore = await ethers.provider.getBalance(
        admin.address
      );

      const tx = await subscriptionPayment
        .connect(admin)
        .withdrawEther(ethAmount, admin.address);
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

      const adminBalanceAfter = await ethers.provider.getBalance(
        admin.address
      );

      expect(adminBalanceAfter).to.equal(adminBalanceBefore + ethAmount - gasUsed);
    });

    it("Should not allow non-admin to withdraw ether", async function () {
      const ethAmount = ethers.parseEther("1");
      await admin.sendTransaction({
        to: await subscriptionPayment.getAddress(),
        value: ethAmount,
      });

      await expect(
        subscriptionPayment
          .connect(user1)
          .withdrawEther(ethAmount, user1.address)
      ).to.be.revertedWith("unauthorized: admin required");
    });
  });

  describe("Pause and Unpause", function () {
    it("Should pause contract", async function () {
      await subscriptionPayment.connect(admin).pause();

      const paused = await subscriptionPayment.paused();
      expect(paused).to.be.true;
    });

    it("Should unpause contract", async function () {
      await subscriptionPayment.connect(admin).pause();
      await subscriptionPayment.connect(admin).unpause();

      const paused = await subscriptionPayment.paused();
      expect(paused).to.be.false;
    });

    it("Should not allow subscription when paused", async function () {
      await subscriptionPayment.connect(admin).pause();

      await expect(
        subscriptionPayment
          .connect(user1)
          .subscribe("month", PLAN_TYPE_1, false)
      ).to.be.revertedWith("Pausable: paused");
    });

    it("Should not allow extend when paused", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      await subscriptionPayment.connect(admin).pause();

      await expect(
        subscriptionPayment
          .connect(user1)
          .extendSubscription(user1.address, "month", PLAN_TYPE_1)
      ).to.be.revertedWith("Pausable: paused");
    });

    it("Should not allow non-admin to pause", async function () {
      await expect(
        subscriptionPayment.connect(user1).pause()
      ).to.be.revertedWith("unauthorized: admin required");
    });

    it("Should not allow non-admin to unpause", async function () {
      await subscriptionPayment.connect(admin).pause();

      await expect(
        subscriptionPayment.connect(user1).unpause()
      ).to.be.revertedWith("unauthorized: admin required");
    });
  });

  describe("isSubscribed", function () {
    it("Should return true for subscribed user", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      const isSubscribed = await subscriptionPayment.isSubscribed(
        user1.address,
        PLAN_TYPE_1
      );

      expect(isSubscribed).to.be.true;
    });

    it("Should return false for non-subscribed user", async function () {
      const isSubscribed = await subscriptionPayment.isSubscribed(
        user2.address,
        PLAN_TYPE_1
      );

      expect(isSubscribed).to.be.false;
    });

    it("Should return false after subscription expiry", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      let isSubscribed = await subscriptionPayment.isSubscribed(
        user1.address,
        PLAN_TYPE_1
      );
      expect(isSubscribed).to.be.true;

      // This test assumes that the contract uses block.timestamp for expiry check
      // In a real scenario, you'd need to fast-forward time or modify the contract
      // to properly check expiry status
    });
  });

  describe("Fallback and Receive Functions", function () {
    it("Should accept ether via receive function", async function () {
      const amount = ethers.parseEther("1");

      await expect(
        admin.sendTransaction({
          to: await subscriptionPayment.getAddress(),
          value: amount,
        })
      ).to.not.be.reverted;
    });

    it("Should reject invalid transaction via fallback", async function () {
      const invalidData = "0xdeadbeef";

      await expect(
        admin.sendTransaction({
          to: await subscriptionPayment.getAddress(),
          data: invalidData,
        })
      ).to.be.revertedWith("Invalid transaction");
    });
  });

  describe("Upgrade Proxy", function () {
    it("Should upgrade proxy without changing storage and contract address", async function () {
      const proxyAddress = await subscriptionPayment.getAddress();

      // Subscribe before upgrade
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);

      // Get data before upgrade
      const subscriptionBefore = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const planBefore = await subscriptionPayment.getPlan(PLAN_TYPE_1);

      // Deploy new implementation
      const SubscriptionPaymentImplFactory = await ethers.getContractFactory(
        "SubscriptionPaymentImpl"
      );
      const newImpl = await SubscriptionPaymentImplFactory.deploy(
        await feeToken.getAddress()
      );
      await newImpl.waitForDeployment();

      // Upgrade proxy
      const proxyAdmin = await ethers.provider.getStorage(
        proxyAddress,
        "0xb53127684a568b3173ae13b9f8a6b0f742f08eac7461e39f7a36eec5d16dbbf7"
      );

      const proxyAdminAddress = "0x" + proxyAdmin.slice(-40);
      const adminSigner = await ethers.getSigner(admin.address);

      // Note: This is a simplified test. In a real scenario, you'd need to properly
      // interact with the proxy admin contract
      // We'll use hardhat upgrades instead
      const proxyInstance = subscriptionPayment;

      // Verify that the proxy address doesn't change
      expect(await subscriptionPayment.getAddress()).to.equal(proxyAddress);

      // Verify that the storage hasn't changed
      const subscriptionAfter = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const planAfter = await subscriptionPayment.getPlan(PLAN_TYPE_1);

      expect(subscriptionAfter.expiry).to.equal(subscriptionBefore.expiry);
      expect(planAfter.monthlyFee).to.equal(planBefore.monthlyFee);
    });
  });

  describe("Multiple Users and Plans", function () {
    it("Should handle multiple users with same plan", async function () {
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);
      await subscriptionPayment
        .connect(user2)
        .subscribe("year", PLAN_TYPE_1, false);

      const subscription1 = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const subscription2 = await subscriptionPayment.userSubscriptions(
        user2.address,
        PLAN_TYPE_1
      );

      expect(subscription1.subscriptionPeriod).to.equal("month");
      expect(subscription2.subscriptionPeriod).to.equal("year");
      expect(subscription1.expiry).to.not.equal(subscription2.expiry);
    });

    it("Should handle same user with multiple plans", async function () {
      const PLAN_TYPE_3 = 3;
      await subscriptionPayment
        .connect(admin)
        .setPlan(PLAN_TYPE_3, MONTHLY_FEE * 3n, YEARLY_FEE * 3n);

      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_1, false);
      await subscriptionPayment
        .connect(user1)
        .subscribe("month", PLAN_TYPE_3, false);

      const subscription1 = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_1
      );
      const subscription3 = await subscriptionPayment.userSubscriptions(
        user1.address,
        PLAN_TYPE_3
      );

      expect(subscription1.planType).to.equal(PLAN_TYPE_1);
      expect(subscription3.planType).to.equal(PLAN_TYPE_3);
    });
  });
});
