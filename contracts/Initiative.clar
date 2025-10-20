(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-ALREADY-SIGNED u101)
(define-constant ERR-DEADLINE-PASSED u102)
(define-constant ERR-THRESHOLD-NOT-MET u103)
(define-constant ERR-INVALID-INITIATIVE u104)
(define-constant ERR-INVALID-TITLE u105)
(define-constant ERR-INVALID-DESCRIPTION u106)
(define-constant ERR-INVALID-THRESHOLD u107)
(define-constant ERR-INVALID-DEADLINE u108)
(define-constant ERR-INITIATIVE-EXPIRED u109)
(define-constant ERR-INITIATIVE-NOT-ACTIVE u110)
(define-constant ERR-INVALID-CREATOR u111)
(define-constant ERR-SIGNATURE-NOT-VERIFIED u112)
(define-constant ERR-INVALID-STATUS u113)
(define-constant ERR-INVALID-UPDATE-PARAM u114)
(define-constant ERR-UPDATE-NOT-ALLOWED u115)
(define-constant ERR-MAX-INITIATIVES-EXCEEDED u116)
(define-constant ERR-INVALID-LOCATION u117)
(define-constant ERR-INVALID-CATEGORY u118)
(define-constant ERR-INVALID-QUORUM u119)
(define-constant ERR-INVALID-REWARD u120)
(define-constant ERR-INSUFFICIENT-REWARD u121)
(define-constant ERR-REWARD-CLAIMED u122)
(define-constant ERR-NOT-CREATOR u123)
(define-constant ERR-ALREADY-TRIGGERED u124)
(define-constant ERR-INVALID-SIGNER u125)

(define-data-var next-initiative-id uint u0)
(define-data-var max-initiatives uint u1000)
(define-data-var creation-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map initiatives
  uint
  {
    title: (string-ascii 100),
    description: (string-utf8 500),
    threshold: uint,
    deadline: uint,
    signature-count: uint,
    status: bool,
    creator: principal,
    timestamp: uint,
    category: (string-ascii 50),
    location: (string-ascii 100),
    quorum: uint,
    reward-pool: uint,
    triggered: bool
  }
)

(define-map initiatives-by-title
  (string-ascii 100)
  uint
)

(define-map signers
  { initiative-id: uint, signer: principal }
  bool
)

(define-map initiative-updates
  uint
  {
    update-title: (string-ascii 100),
    update-description: (string-utf8 500),
    update-threshold: uint,
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-initiative (id uint))
  (map-get? initiatives id)
)

(define-read-only (get-initiative-updates (id uint))
  (map-get? initiative-updates id)
)

(define-read-only (is-initiative-registered (title (string-ascii 100)))
  (is-some (map-get? initiatives-by-title title))
)

(define-read-only (has-signed (id uint) (signer principal))
  (default-to false (map-get? signers { initiative-id: id, signer: signer }))
)

(define-read-only (get-signature-count (id uint))
  (match (map-get? initiatives id)
    init (get signature-count init)
    u0
  )
)

(define-private (validate-title (title (string-ascii 100)))
  (if (and (> (len title) u0) (<= (len title) u100))
    (ok true)
    (err ERR-INVALID-TITLE)
  )
)

(define-private (validate-description (desc (string-utf8 500)))
  (if (<= (len desc) u500)
    (ok true)
    (err ERR-INVALID-DESCRIPTION)
  )
)

(define-private (validate-threshold (thresh uint))
  (if (> thresh u0)
    (ok true)
    (err ERR-INVALID-THRESHOLD)
  )
)

(define-private (validate-deadline (dl uint))
  (if (> dl block-height)
    (ok true)
    (err ERR-INVALID-DEADLINE)
  )
)

(define-private (validate-category (cat (string-ascii 50)))
  (if (and (> (len cat) u0) (<= (len cat) u50))
    (ok true)
    (err ERR-INVALID-CATEGORY)
  )
)

(define-private (validate-location (loc (string-ascii 100)))
  (if (<= (len loc) u100)
    (ok true)
    (err ERR-INVALID-LOCATION)
  )
)

(define-private (validate-quorum (q uint))
  (if (and (> q u0) (<= q u100))
    (ok true)
    (err ERR-INVALID-QUORUM)
  )
)

(define-private (validate-reward (r uint))
  (if (>= r u0)
    (ok true)
    (err ERR-INVALID-REWARD)
  )
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p tx-sender))
    (ok true)
    (err ERR-INVALID-SIGNER)
  )
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (asserts! (is-none (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-initiatives (new-max uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set max-initiatives new-max)
    (ok true)
  )
)

(define-public (set-creation-fee (new-fee uint))
  (begin
    (asserts! (is-some (var-get authority-contract)) (err ERR-NOT-AUTHORIZED))
    (var-set creation-fee new-fee)
    (ok true)
  )
)

(define-public (create-initiative
  (title (string-ascii 100))
  (description (string-utf8 500))
  (threshold uint)
  (deadline uint)
  (category (string-ascii 50))
  (location (string-ascii 100))
  (quorum uint)
  (reward uint)
)
  (let
    (
      (next-id (var-get next-initiative-id))
      (current-max (var-get max-initiatives))
      (authority (var-get authority-contract))
    )
    (asserts! (< next-id current-max) (err ERR-MAX-INITIATIVES-EXCEEDED))
    (try! (validate-title title))
    (try! (validate-description description))
    (try! (validate-threshold threshold))
    (try! (validate-deadline deadline))
    (try! (validate-category category))
    (try! (validate-location location))
    (try! (validate-quorum quorum))
    (try! (validate-reward reward))
    (asserts! (is-none (map-get? initiatives-by-title title)) (err ERR-INVALID-INITIATIVE))
    (match authority auth
      (try! (stx-transfer? (var-get creation-fee) tx-sender auth))
      (err ERR-NOT-AUTHORIZED)
    )
    (map-set initiatives next-id
      {
        title: title,
        description: description,
        threshold: threshold,
        deadline: deadline,
        signature-count: u0,
        status: true,
        creator: tx-sender,
        timestamp: block-height,
        category: category,
        location: location,
        quorum: quorum,
        reward-pool: reward,
        triggered: false
      }
    )
    (map-set initiatives-by-title title next-id)
    (var-set next-initiative-id (+ next-id u1))
    (print { event: "initiative-created", id: next-id })
    (ok next-id)
  )
)

(define-public (add-signature (id uint))
  (let ((init (unwrap! (map-get? initiatives id) (err ERR-INVALID-INITIATIVE))))
    (asserts! (get status init) (err ERR-INITIATIVE-NOT-ACTIVE))
    (asserts! (< block-height (get deadline init)) (err ERR-DEADLINE-PASSED))
    (asserts! (not (has-signed id tx-sender)) (err ERR-ALREADY-SIGNED))
    (map-set signers { initiative-id: id, signer: tx-sender } true)
    (map-set initiatives id
      (merge init { signature-count: (+ (get signature-count init) u1) })
    )
    (print { event: "signature-added", id: id, signer: tx-sender })
    (if (>= (+ (get signature-count init) u1) (get threshold init))
      (begin
        (map-set initiatives id (merge init { triggered: true }))
        (print { event: "referendum-triggered", id: id })
        (ok true)
      )
      (ok false)
    )
  )
)

(define-public (update-initiative
  (id uint)
  (new-title (string-ascii 100))
  (new-description (string-utf8 500))
  (new-threshold uint)
)
  (let ((init (unwrap! (map-get? initiatives id) (err ERR-INVALID-INITIATIVE))))
    (asserts! (is-eq (get creator init) tx-sender) (err ERR-NOT-CREATOR))
    (asserts! (not (get triggered init)) (err ERR-ALREADY-TRIGGERED))
    (try! (validate-title new-title))
    (try! (validate-description new-description))
    (try! (validate-threshold new-threshold))
    (let ((old-title (get title init)))
      (if (not (is-eq old-title new-title))
        (begin
          (map-delete initiatives-by-title old-title)
          (map-set initiatives-by-title new-title id)
        )
        (ok true)
      )
    )
    (map-set initiatives id
      (merge init
        {
          title: new-title,
          description: new-description,
          threshold: new-threshold,
          timestamp: block-height
        }
      )
    )
    (map-set initiative-updates id
      {
        update-title: new-title,
        update-description: new-description,
        update-threshold: new-threshold,
        update-timestamp: block-height,
        updater: tx-sender
      }
    )
    (print { event: "initiative-updated", id: id })
    (ok true)
  )
)

(define-public (claim-reward (id uint))
  (let ((init (unwrap! (map-get? initiatives id) (err ERR-INVALID-INITIATIVE))))
    (asserts! (get triggered init) (err ERR-THRESHOLD-NOT-MET))
    (asserts! (is-eq (get creator init) tx-sender) (err ERR-NOT-CREATOR))
    (asserts! (> (get reward-pool init) u0) (err ERR-INSUFFICIENT-REWARD))
    (try! (as-contract (stx-transfer? (get reward-pool init) tx-sender tx-sender)))
    (map-set initiatives id (merge init { reward-pool: u0 }))
    (print { event: "reward-claimed", id: id, amount: (get reward-pool init) })
    (ok true)
  )
)

(define-public (get-initiative-count)
  (ok (var-get next-initiative-id))
)

(define-public (check-initiative-existence (title (string-ascii 100)))
  (ok (is-initiative-registered title))
)