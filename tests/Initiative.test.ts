import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, stringUtf8CV, uintCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_ALREADY_SIGNED = 101;
const ERR_DEADLINE_PASSED = 102;
const ERR_THRESHOLD_NOT_MET = 103;
const ERR_INVALID_INITIATIVE = 104;
const ERR_INVALID_TITLE = 105;
const ERR_INVALID_DESCRIPTION = 106;
const ERR_INVALID_THRESHOLD = 107;
const ERR_INVALID_DEADLINE = 108;
const ERR_INITIATIVE_NOT_ACTIVE = 110;
const ERR_MAX_INITIATIVES_EXCEEDED = 116;
const ERR_INVALID_CATEGORY = 118;
const ERR_INVALID_LOCATION = 117;
const ERR_INVALID_QUORUM = 119;
const ERR_INVALID_REWARD = 120;
const ERR_NOT_CREATOR = 123;
const ERR_ALREADY_TRIGGERED = 124;
const ERR_INSUFFICIENT_REWARD = 121;

interface Initiative {
  title: string;
  description: string;
  threshold: number;
  deadline: number;
  signatureCount: number;
  status: boolean;
  creator: string;
  timestamp: number;
  category: string;
  location: string;
  quorum: number;
  rewardPool: number;
  triggered: boolean;
}

interface InitiativeUpdate {
  updateTitle: string;
  updateDescription: string;
  updateThreshold: number;
  updateTimestamp: number;
  updater: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class InitiativeMock {
  state: {
    nextInitiativeId: number;
    maxInitiatives: number;
    creationFee: number;
    authorityContract: string | null;
    initiatives: Map<number, Initiative>;
    initiativesByTitle: Map<string, number>;
    signers: Map<string, boolean>;
    initiativeUpdates: Map<number, InitiativeUpdate>;
  } = {
    nextInitiativeId: 0,
    maxInitiatives: 1000,
    creationFee: 500,
    authorityContract: null,
    initiatives: new Map(),
    initiativesByTitle: new Map(),
    signers: new Map(),
    initiativeUpdates: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  stxTransfers: Array<{ amount: number; from: string; to: string | null }> = [];

  reset() {
    this.state = {
      nextInitiativeId: 0,
      maxInitiatives: 1000,
      creationFee: 500,
      authorityContract: null,
      initiatives: new Map(),
      initiativesByTitle: new Map(),
      signers: new Map(),
      initiativeUpdates: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.stxTransfers = [];
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (this.state.authorityContract !== null) return { ok: false, value: ERR_NOT_AUTHORIZED };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  createInitiative(
    title: string,
    description: string,
    threshold: number,
    deadline: number,
    category: string,
    location: string,
    quorum: number,
    reward: number
  ): Result<number> {
    if (this.state.nextInitiativeId >= this.state.maxInitiatives) return { ok: false, value: ERR_MAX_INITIATIVES_EXCEEDED };
    if (title.length === 0 || title.length > 100) return { ok: false, value: ERR_INVALID_TITLE };
    if (description.length > 500) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (threshold <= 0) return { ok: false, value: ERR_INVALID_THRESHOLD };
    if (deadline <= this.blockHeight) return { ok: false, value: ERR_INVALID_DEADLINE };
    if (category.length === 0 || category.length > 50) return { ok: false, value: ERR_INVALID_CATEGORY };
    if (location.length > 100) return { ok: false, value: ERR_INVALID_LOCATION };
    if (quorum <= 0 || quorum > 100) return { ok: false, value: ERR_INVALID_QUORUM };
    if (reward < 0) return { ok: false, value: ERR_INVALID_REWARD };
    if (this.state.initiativesByTitle.has(title)) return { ok: false, value: ERR_INVALID_INITIATIVE };
    if (!this.state.authorityContract) return { ok: false, value: ERR_NOT_AUTHORIZED };

    this.stxTransfers.push({ amount: this.state.creationFee, from: this.caller, to: this.state.authorityContract });

    const id = this.state.nextInitiativeId;
    const initiative: Initiative = {
      title,
      description,
      threshold,
      deadline,
      signatureCount: 0,
      status: true,
      creator: this.caller,
      timestamp: this.blockHeight,
      category,
      location,
      quorum,
      rewardPool: reward,
      triggered: false,
    };
    this.state.initiatives.set(id, initiative);
    this.state.initiativesByTitle.set(title, id);
    this.state.nextInitiativeId++;
    return { ok: true, value: id };
  }

  addSignature(id: number): Result<boolean> {
    const init = this.state.initiatives.get(id);
    if (!init) return { ok: false, value: ERR_INVALID_INITIATIVE };
    if (!init.status) return { ok: false, value: ERR_INITIATIVE_NOT_ACTIVE };
    if (this.blockHeight >= init.deadline) return { ok: false, value: ERR_DEADLINE_PASSED };
    const signerKey = `${id}-${this.caller}`;
    if (this.state.signers.get(signerKey)) return { ok: false, value: ERR_ALREADY_SIGNED };

    this.state.signers.set(signerKey, true);
    init.signatureCount += 1;
    this.state.initiatives.set(id, init);

    if (init.signatureCount >= init.threshold) {
      init.triggered = true;
      this.state.initiatives.set(id, init);
      return { ok: true, value: true };
    }
    return { ok: true, value: false };
  }

  updateInitiative(id: number, newTitle: string, newDescription: string, newThreshold: number): Result<boolean> {
    const init = this.state.initiatives.get(id);
    if (!init) return { ok: false, value: ERR_INVALID_INITIATIVE };
    if (init.creator !== this.caller) return { ok: false, value: ERR_NOT_CREATOR };
    if (init.triggered) return { ok: false, value: ERR_ALREADY_TRIGGERED };
    if (newTitle.length === 0 || newTitle.length > 100) return { ok: false, value: ERR_INVALID_TITLE };
    if (newDescription.length > 500) return { ok: false, value: ERR_INVALID_DESCRIPTION };
    if (newThreshold <= 0) return { ok: false, value: ERR_INVALID_THRESHOLD };
    if (this.state.initiativesByTitle.has(newTitle) && this.state.initiativesByTitle.get(newTitle) !== id) {
      return { ok: false, value: ERR_INVALID_INITIATIVE };
    }

    const updated: Initiative = { ...init, title: newTitle, description: newDescription, threshold: newThreshold, timestamp: this.blockHeight };
    this.state.initiatives.set(id, updated);
    this.state.initiativesByTitle.delete(init.title);
    this.state.initiativesByTitle.set(newTitle, id);
    this.state.initiativeUpdates.set(id, {
      updateTitle: newTitle,
      updateDescription: newDescription,
      updateThreshold: newThreshold,
      updateTimestamp: this.blockHeight,
      updater: this.caller,
    });
    return { ok: true, value: true };
  }

  claimReward(id: number): Result<boolean> {
    const init = this.state.initiatives.get(id);
    if (!init) return { ok: false, value: ERR_INVALID_INITIATIVE };
    if (!init.triggered) return { ok: false, value: ERR_THRESHOLD_NOT_MET };
    if (init.creator !== this.caller) return { ok: false, value: ERR_NOT_CREATOR };
    if (init.rewardPool <= 0) return { ok: false, value: ERR_INSUFFICIENT_REWARD };

    this.stxTransfers.push({ amount: init.rewardPool, from: "contract", to: this.caller });
    init.rewardPool = 0;
    this.state.initiatives.set(id, init);
    return { ok: true, value: true };
  }

  getInitiativeCount(): Result<number> {
    return { ok: true, value: this.state.nextInitiativeId };
  }

  checkInitiativeExistence(title: string): Result<boolean> {
    return { ok: true, value: this.state.initiativesByTitle.has(title) };
  }
}

describe("InitiativeMock", () => {
  let contract: InitiativeMock;

  beforeEach(() => {
    contract = new InitiativeMock();
    contract.reset();
  });

  it("creates an initiative successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const init = contract.state.initiatives.get(0);
    expect(init?.title).toBe("TestInit");
    expect(init?.threshold).toBe(100);
    expect(contract.stxTransfers).toEqual([{ amount: 500, from: "ST1TEST", to: "ST2TEST" }]);
  });

  it("rejects duplicate titles", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    const result = contract.createInitiative("TestInit", "NewDesc", 200, 2000, "NewCat", "NewLoc", 60, 300);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_INITIATIVE);
  });

  it("rejects already signed", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    contract.addSignature(0);
    const result = contract.addSignature(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_SIGNED);
  });

  it("updates initiative successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("OldTitle", "OldDesc", 100, 1000, "Category", "Location", 50, 200);
    const result = contract.updateInitiative(0, "NewTitle", "NewDesc", 150);
    expect(result.ok).toBe(true);
    const init = contract.state.initiatives.get(0);
    expect(init?.title).toBe("NewTitle");
    expect(init?.description).toBe("NewDesc");
    expect(init?.threshold).toBe(150);
  });

  it("rejects update by non-creator", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    contract.caller = "ST3FAKE";
    const result = contract.updateInitiative(0, "NewTitle", "NewDesc", 150);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_CREATOR);
  });

  it("claims reward successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 1, 1000, "Category", "Location", 50, 200);
    contract.addSignature(0);
    const result = contract.claimReward(0);
    expect(result.ok).toBe(true);
    const init = contract.state.initiatives.get(0);
    expect(init?.rewardPool).toBe(0);
    expect(contract.stxTransfers.length).toBe(2);
  });

  it("rejects claim without threshold met", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    const result = contract.claimReward(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_THRESHOLD_NOT_MET);
  });

  it("gets initiative count correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("Init1", "Desc1", 100, 1000, "Cat1", "Loc1", 50, 200);
    contract.createInitiative("Init2", "Desc2", 200, 2000, "Cat2", "Loc2", 60, 300);
    const result = contract.getInitiativeCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("checks existence correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    const result = contract.checkInitiativeExistence("TestInit");
    expect(result.value).toBe(true);
    const result2 = contract.checkInitiativeExistence("NonExistent");
    expect(result2.value).toBe(false);
  });

  it("parses with Clarity types", () => {
    const titleCV = stringAsciiCV("TestInit");
    const descCV = stringUtf8CV("Description");
    const threshCV = uintCV(100);
    expect(titleCV.value).toBe("TestInit");
    expect(descCV.value).toBe("Description");
    expect(threshCV.value).toEqual(BigInt(100));
  });

  it("rejects creation without authority", () => {
    const result = contract.createInitiative("TestInit", "Description", 100, 1000, "Category", "Location", 50, 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects invalid title", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.createInitiative("", "Description", 100, 1000, "Category", "Location", 50, 200);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TITLE);
  });

  it("rejects max initiatives exceeded", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.state.maxInitiatives = 1;
    contract.createInitiative("Init1", "Desc1", 100, 1000, "Cat1", "Loc1", 50, 200);
    const result = contract.createInitiative("Init2", "Desc2", 200, 2000, "Cat2", "Loc2", 60, 300);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_MAX_INITIATIVES_EXCEEDED);
  });
});