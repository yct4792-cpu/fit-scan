// T09 translations: every key used by the screens exists in English, Chinese and Malay, and placeholders match.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DICT } from '../../src/ui/i18n.js';

const src = fs.readdirSync(new URL('../../src/ui/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'i18n.js').map(f => fs.readFileSync(new URL('../../src/ui/' + f, import.meta.url), 'utf8')).join('\n');
const literal = [...src.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)].map(m => m[1]);
const ternary = [...src.matchAll(/t\([^()]*\?\s*'([A-Za-z0-9_]+)'\s*:\s*'([A-Za-z0-9_]+)'/g)].flatMap(m => [m[1], m[2]]);

test('T09 every literal key exists in all three languages', () => {
  const keys = [...new Set([...literal, ...ternary])];
  for (const lang of ['en', 'zh', 'ms']) { const miss = keys.filter(k => !(k in DICT[lang]) && !/_$/.test(k)); assert.deepEqual(miss, [], lang); }
});
test('T09 the three languages have the same keys and the same {placeholders}', () => {
  const ph = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for (const k of Object.keys(DICT.en)) for (const l of ['zh', 'ms']) { assert.ok(k in DICT[l], l + ' ' + k); assert.equal(ph(DICT[l][k]), ph(DICT.en[k]), l + ' ' + k); }
});
test('T09 codes produced by the engines all have text', async () => {
  const codes = { p_: ['need_four_points', 'duplicate_points', 'collinear_points', 'wrong_corner_order', 'not_convex', 'reference_too_small', 'reference_cropped', 'too_much_perspective', 'corner_angle_implausible', 'ill_conditioned', 'orientation_looks_swapped', 'no_reference', 'paper_edge_unclear', 'paper_edges_not_straight', 'paper_not_flat', 'looks_like_letter_not_a4', 'looks_like_a4_not_letter', 'paper_shape_mismatch', 'garment_not_found', 'low_contrast', 'garment_cropped', 'garment_touches_paper', 'no_surface_visible', 'not_symmetric', 'underarms_not_found', 'sleeves_not_found', 'collar_not_found', 'long_sleeve_suspected', 'uneven_hem', 'curved_hem', 'shoulder_tip_unclear', 'no_person', 'extra_person', 'landmarks_unclear', 'head_cropped', 'feet_missing', 'person_too_small', 'posture_unclear', 'not_front_view', 'not_side_view', 'shoulders_not_level', 'torso_not_found', 'arm_on_chest', 'arm_covers_side', 'arms_touching_torso', 'uneven_outline', 'height_missing', 'hair_out_of_range', 'loose_clothing', 'duplicate_photo', 'inconsistent_level', 'implausible_depth_to_width', 'markers_missing', 'only_three_markers', 'mat_inconsistent', 'mat_geometry_unstable', 'print_scale_not_checked', 'marker_misidentified', 'unknown_marker'],
    err_: ['not_a_number', 'not_positive', 'too_small', 'too_large'], m_: ['tape', 'manual_points', 'automatic', 'corrected', 'derived'], ct_: ['body_range', 'flat_garment', 'garment_circumference'], cs_: ['scan', 'manual', 'csv', 'json', 'ocr', 'demo', 'link'], st_: ['detected', 'suggested', 'manual', 'corrected', 'unavailable'] };
  for (const [pre, list] of Object.entries(codes)) for (const c of list) for (const l of ['en', 'zh', 'ms']) assert.ok((pre + c) in DICT[l], l + ' ' + pre + c);
});
