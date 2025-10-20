# 🗳️ Tokenized Citizen Initiatives for Referendums

Welcome to a revolutionary Web3 platform that empowers citizens to drive democratic change! This project uses the Stacks blockchain to tokenize citizen initiatives, where signatures for referendums are collected as unique NFTs. It solves real-world problems like fraud in signature collection, lack of transparency in petitions, and barriers to civic participation by making the process verifiable, immutable, and accessible globally.

## ✨ Features

🗳️ Create and launch citizen initiatives as smart contracts  
🖋️ Collect signatures via mintable NFTs, ensuring uniqueness and verifiability  
✅ Automatic threshold checks to trigger referendums  
🔒 Voter registration with identity verification to prevent duplicates  
📊 Transparent voting and result tallying on-chain  
🏆 Incentive mechanisms for participants using governance tokens  
🔍 Audit trails for all actions to ensure accountability  
🌍 Global accessibility without geographic restrictions  

## 🛠 How It Works

This project leverages Clarity smart contracts on the Stacks blockchain for secure, decentralized execution. It involves 8 smart contracts for modularity, security, and scalability:

1. **InitiativeFactory.clar**: Factory contract to deploy new Initiative contracts. Handles creation parameters like title, description, signature threshold, and deadline.
2. **Initiative.clar**: Core contract for each initiative. Stores proposal details, tracks signature count, and emits events when thresholds are met to trigger referendums.
3. **SignatureNFT.clar**: NFT contract for minting unique signature tokens. Each NFT represents a verified signature, linked to a voter's address and initiative ID.
4. **VoterRegistry.clar**: Registers and verifies voters using simple on-chain proofs (e.g., address whitelisting or basic KYC hooks). Prevents multiple signatures per voter.
5. **GovernanceToken.clar**: Fungible token (STX or custom SIP-010) for incentives. Rewards initiators or signers based on participation.
6. **Referendum.clar**: Deployed when an initiative reaches its threshold. Manages yes/no voting periods, tallies votes, and finalizes outcomes immutably.
7. **Escrow.clar**: Holds funds or tokens for initiative bounties or rewards, releasing them based on successful referendum triggers.
8. **AuditLogger.clar**: Logs all key events across contracts for transparency. Allows public querying of transaction histories.

**For Citizens/Initiators**

- Register as a voter via the VoterRegistry contract (provide your Stacks address).
- Use InitiativeFactory to create a new initiative: Pass title, description, required signatures (e.g., 10,000), and deadline.
- Share the initiative ID publicly.
- To sign: Call the SignatureNFT contract to mint an NFT for the initiative (costs a small fee in STX to prevent spam).
- The Initiative contract automatically updates the signature count.
- Once the threshold is hit, a Referendum contract is auto-deployed for voting.

**For Voters**

- Verify your eligibility in VoterRegistry.
- During the referendum phase, call the Referendum contract to cast a yes/no vote (linked to your address for one-vote-per-person).
- View real-time tallies and results on-chain.

**For Verifiers/Auditors**

- Query AuditLogger for full event logs.
- Use get-initiative-details or get-referendum-results functions to inspect data.
- Verify NFT ownership via SignatureNFT to confirm signatures.

This setup ensures tamper-proof democracy: NFTs prevent fake signatures, blockchain timestamps provide proof, and modular contracts allow easy upgrades. Deploy on Stacks for Bitcoin-secured finality!

## 🚀 Getting Started

1. Install the Clarity SDK and Stacks wallet.
2. Deploy the contracts in order: Start with VoterRegistry and GovernanceToken, then InitiativeFactory.
3. Test on the Stacks testnet: Create an initiative, collect NFT signatures, and simulate a referendum.
4. Integrate with a frontend (e.g., React + Hiro Wallet) for user-friendly interactions.

Join the movement for blockchain-powered civic engagement! 🚀