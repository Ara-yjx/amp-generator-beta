import { cloneDeep } from 'lodash';
import type { AmpParams } from './ampTypes';
import { emptyAmpParams } from './emptyAmpParams';
import { generateQsfString } from './generate';

function exportedField(params: AmpParams, field: string) {
  const qsf = JSON.parse(generateQsfString(params));
  const inputs = qsf.SurveyElements[1].Payload.Flow[0].EmbeddedData;
  return JSON.parse(inputs.find((entry: { Field: string }) => entry.Field === field).Value);
}

test('repeated freeform QSF exports preserve editor pool and preview references', () => {
  const params = cloneDeep(emptyAmpParams);
  params.trialType = 'advanced';
  params.advancedTimeline = {
    pages: [{
      layoutType: 'freeform',
      layoutedDisplays: [[{ displaySrc: ['blank'] }]],
      response: {
        keyboard: { enabled: false, keys: [] },
        timeout: { enabled: true, duration: 1000 },
        mouseClick: { enabled: false },
      },
      freeformDisplays: {
        width: 100, height: 100, snap: 10,
        elements: { children: [{ data: {
          uid: 20, name: 'Question',
          boxStyle: { width: 50, height: 50, x: 0, y: 0, rotate: 0 },
          displayItem: { displaySrc: ['pool', [1]] },
          previewStimuliItemRef: { poolIndex: 1, itemIndex: 0 },
        } }] },
      },
    }],
  };
  const savedSettings = cloneDeep(params);
  for (let exportNumber = 0; exportNumber < 3; exportNumber++) {
    const canvas = exportedField(params, 'timeline').pages[0].freeformDisplays;
    const element = canvas.elements.children[0].data;
    expect(element.displayItem.displaySrc).toEqual(['pool', [2]]);
    expect(element).not.toHaveProperty('previewStimuliItemRef');
    expect(canvas).not.toHaveProperty('snap');
    expect(params).toEqual(savedSettings);
  }
});

test('priming exports only enabled pools and preserves original pool numbers when toggled', () => {
  const params = cloneDeep(emptyAmpParams);
  for (const [index, pool] of params.stimuli.entries()) {
    pool.prime = [{
      uid: 100 + index, name: 'learned', includeUids: [pool.items[0].uid], excludeUids: [], overrideCount: 20,
    }];
  }
  params.stimuli[1].isEnablePriming = true;
  const secondRule = { name: 'stimuli_2_learned', pool: 2, include: [1], overrideCount: 20 };
  expect(exportedField(params, 'primes')).toEqual([secondRule]);
  params.stimuli[1].isEnablePriming = false;
  expect(exportedField(params, 'primes')).toEqual([]);
  params.stimuli[1].isEnablePriming = true;
  expect(exportedField(params, 'primes')).toEqual([secondRule]);
});
