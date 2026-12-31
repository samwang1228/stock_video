// Single source of truth for timing, scenes, subtitles, and sound cues.
export const DUR = 30.0;
export const FPS = 30;
export const BPM = 96; // 1 beat = 0.625s

export const SCENES = [
  { id: 'filing',   num: '01', t0: 0.0,  t1: 6.0,  label: 'BIS ENTITY LIST' },
  { id: 'alias',    num: '02', t0: 6.0,  t1: 14.0, label: 'ALIAS FIELD' },
  { id: 'relation', num: '03', t0: 14.0, t1: 22.0, label: 'ENTITY CLARIFICATION' },
  { id: 'takeaway', num: '04', t0: 22.0, t1: 30.0, label: 'COMPLIANCE TAKEAWAY' },
];

// Exact Traditional Chinese (Taiwan) narration & subtitle cues
export const SUBS = [
  {
    id: 's1',
    t0: 0.05,
    t1: 6.25,
    lines: [
      '2026年12月18日，美國商務部工業與安全局 BIS，',
      '將華運國際物流列入出口管制實體清單。',
    ],
    text: '2026年12月18日，美國商務部工業與安全局 BIS，將華運國際物流列入出口管制實體清單。',
  },
  {
    id: 's2',
    t0: 6.42,
    t1: 13.15,
    lines: [
      '令人意外的是，這份清單的「別名」欄位中，',
      '竟同時出現了台灣網通廠智邦科技的英文名稱。',
    ],
    text: '令人意外的是，這份清單的「別名」欄位中，竟同時出現了台灣網通廠智邦科技的英文名稱。',
  },
  {
    id: 's3a',
    t0: 13.30,
    t1: 18.51,
    lines: [
      '智邦隨即發布重大訊息澄清，公司與華運並無股權或控制關係，',
      '僅為業務合作與倉儲租賃往來，',
    ],
    text: '智邦隨即發布重大訊息澄清，公司與華運並無股權或控制關係，僅為業務合作與倉儲租賃往來，',
  },
  {
    id: 's3b',
    t0: 18.60,
    t1: 22.57,
    lines: [
      '已在12月19日全面終止合作，',
      '並委請律師向 BIS 申請移除別名。',
    ],
    text: '已在12月19日全面終止合作，並委請律師向 BIS 申請移除別名。',
  },
  {
    id: 's4',
    t0: 22.72,
    t1: 29.89,
    lines: [
      '這起事件也提醒所有跨國企業：供應鏈合規不只看自己，',
      '合作夥伴的風險也可能透過別名欄位外溢。',
    ],
    text: '這起事件也提醒所有跨國企業：供應鏈合規不只看自己，合作夥伴的風險也可能透過別名欄位外溢。',
  },
];

// Event markers for procedural foley & music cues
export const EV = [
  { t: 0.50,  type: 'card_in',      label: 'BIS card enters' },
  { t: 1.35,  type: 'highlight',    label: 'Primary entity highlighted' },
  { t: 6.00,  type: 'zoom_start',   label: 'Camera zoom into card' },
  { t: 6.80,  type: 'drawer_open',  label: 'Alias field expands' },
  { t: 7.90,  type: 'alias_lock',   label: 'Amber dashed box locks' },
  { t: 14.00, type: 'wipe_nodes',   label: 'Transition to two-node diagram' },
  { t: 15.10, type: 'link_draw',    label: 'Dashed business link connects' },
  { t: 17.65, type: 'link_sever',   label: 'Dashed link severs cleanly' },
  { t: 18.00, type: 'clarify_in',   label: 'Clarification banner settles' },
  { t: 22.00, type: 'wipe_end',     label: 'Transition to closing summary card' },
];
