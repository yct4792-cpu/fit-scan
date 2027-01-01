// Point-of-measure definitions. A measurement is only comparable with another that has the same definitionId.
// Merchant conventions take precedence; a chart states which definition each column uses.

export const GARMENT_DEFS = {
  'flat_chest.below_underarm_10mm': { field: 'flatChest', kind: 'flatWidth', offsetMm: 10,
    en: 'Flat chest: side to side, 1 cm below the underarms', zh: '平铺胸宽：腋下1厘米处左右两侧之间', ms: 'Lebar dada rata: sisi ke sisi, 1 cm di bawah ketiak' },
  'flat_chest.pit_to_pit': { field: 'flatChest', kind: 'flatWidth', offsetMm: 0,
    en: 'Flat chest: underarm point to underarm point', zh: '平铺胸宽：腋点到腋点', ms: 'Lebar dada rata: ketiak ke ketiak' },
  'flat_chest.below_hsp_25mm': { field: 'flatChest', kind: 'flatWidth', offsetMm: null, fromHspMm: 25,
    en: 'Flat chest: measured at a merchant-set distance below the high shoulder point', zh: '平铺胸宽：商家指定的肩颈点以下距离', ms: 'Lebar dada rata: jarak ditetapkan peniaga di bawah titik bahu tinggi' },
  'body_length.hsp_to_hem': { field: 'length', kind: 'garmentLength',
    en: 'Body length: high shoulder point beside the neck, straight down to the hem', zh: '衣长：肩颈点垂直量到下摆', ms: 'Panjang badan: titik bahu tinggi di tepi leher, lurus ke bawah ke kelim' },
  'body_length.centre_back': { field: 'lengthCB', kind: 'garmentLength',
    en: 'Centre-back length: back neck seam to hem (needs the back)', zh: '后中长：后领缝到下摆（需要背面）', ms: 'Panjang tengah belakang: jahitan leher belakang ke kelim (perlu bahagian belakang)' },
  'shoulder.tip_to_tip': { field: 'shoulder', kind: 'flatWidth',
    en: 'Shoulder span: sleeve seam tip to opposite seam tip', zh: '肩宽：袖缝肩点到另一侧肩点', ms: 'Lebar bahu: hujung jahitan lengan ke hujung bertentangan' },
  'sleeve.tip_to_cuff_chord': { field: 'sleeve', kind: 'sleeve',
    en: 'Sleeve length: shoulder seam tip to outer cuff, straight line along the top edge', zh: '袖长：肩点到袖口外角，沿上边直线', ms: 'Panjang lengan: hujung jahitan bahu ke hujung manset, garis lurus' },
  'sleeve_opening.relaxed': { field: 'sleeveOpening', kind: 'smallGarment',
    en: 'Sleeve opening: across the relaxed sleeve end', zh: '袖口宽：平放袖口横量', ms: 'Bukaan lengan: melintang hujung lengan' },
  'hem.side_to_side': { field: 'hem', kind: 'flatWidth',
    en: 'Hem width: across the lower edge between side seams', zh: '下摆宽：两侧缝之间的下边', ms: 'Lebar kelim: melintang tepi bawah antara jahitan sisi' },
  'neck.inside_edges': { field: 'neck', kind: 'smallGarment',
    en: 'Neck width: inside neck edge to opposite inside edge', zh: '领宽：领口内侧到另一侧内侧', ms: 'Lebar leher: tepi dalam leher ke tepi dalam bertentangan' },
  'armhole.straight': { field: 'armhole', kind: 'smallGarment',
    en: 'Straight armhole: shoulder seam tip to underarm, straight line (not the curved seam)', zh: '直线袖窿：肩点到腋点直线（不是弯曲缝线长度）', ms: 'Lubang lengan lurus: hujung bahu ke ketiak, garis lurus' },
  'waist.offset_from_hsp': { field: 'waist', kind: 'flatWidth', needsOffset: true,
    en: 'Waist width: across the tee at a chosen distance below the high shoulder point', zh: '腰宽：肩颈点以下指定距离处横量', ms: 'Lebar pinggang: melintang pada jarak dipilih di bawah titik bahu tinggi' }
};

// The nine fields of a T-shirt, with the default definition for each.
export const GARMENT_FIELDS = [
  ['flatChest', 'flat_chest.below_underarm_10mm'],
  ['length', 'body_length.hsp_to_hem'],
  ['shoulder', 'shoulder.tip_to_tip'],
  ['sleeve', 'sleeve.tip_to_cuff_chord'],
  ['sleeveOpening', 'sleeve_opening.relaxed'],
  ['hem', 'hem.side_to_side'],
  ['neck', 'neck.inside_edges'],
  ['armhole', 'armhole.straight'],
  ['waist', 'waist.offset_from_hsp']
];

export const BODY_DEFS = {
  'body.chest_circumference': { field: 'chest', kind: 'bodyCircumference', en: 'Chest around the body', zh: '胸围', ms: 'Lilitan dada' },
  'body.waist_circumference': { field: 'waist', kind: 'bodyCircumference', en: 'Waist around the body', zh: '腰围', ms: 'Lilitan pinggang' },
  'body.height': { field: 'height', kind: 'height', en: 'Standing height', zh: '身高', ms: 'Tinggi berdiri' },
  'garment.preferred_length': { field: 'length', kind: 'garmentLength', en: 'Preferred tee length (high shoulder point to hem)', zh: '想要的衣长（肩颈点到下摆）', ms: 'Panjang baju pilihan' }
};

// Supported cuts. Only the first gets automatic detection.
export const CUTS = {
  set_in_short: { auto: true, en: 'Standard short-sleeve T-shirt (set-in sleeves)', zh: '标准短袖T恤（装袖）', ms: 'Baju-T lengan pendek biasa' },
  raglan: { auto: false, en: 'Raglan sleeves', zh: '插肩袖', ms: 'Lengan raglan' },
  dropped: { auto: false, en: 'Dropped shoulder / oversized', zh: '落肩/宽松款', ms: 'Bahu jatuh / longgar' },
  long_sleeve: { auto: false, en: 'Long sleeves', zh: '长袖', ms: 'Lengan panjang' },
  polo: { auto: false, en: 'Polo', zh: 'Polo衫', ms: 'Polo' },
  other: { auto: false, en: 'Other or not sure', zh: '其他或不确定', ms: 'Lain-lain atau tidak pasti' }
};
