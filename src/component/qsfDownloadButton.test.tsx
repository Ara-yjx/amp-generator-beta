import { Form, type FormInstance } from '@arco-design/web-react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { emptyAmpParams } from '../data/emptyAmpParams';
import * as generator from '../data/generate';
import { QsfDownloadButton } from './qsfDownloadButton';

test('only a download reads and exports the current full form, including unmounted fields', () => {
  const form = createRef<FormInstance>();
  const generate = jest.spyOn(generator, 'generateQsfString').mockReturnValue('{}');
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const originalURL = window.URL;
  class DownloadURL extends originalURL {
    static createObjectURL = jest.fn().mockReturnValue('blob:download');
    static revokeObjectURL = jest.fn();
  }
  window.URL = DownloadURL;
  jest.useFakeTimers();
  try {
    const controls = (disabled: boolean) => (
      <Form ref={form} initialValues={emptyAmpParams}>
        <QsfDownloadButton disabled={disabled} />
      </Form>
    );
    const { rerender } = render(controls(true));
    const button = screen.getByRole('button', { name: /Generate Qualtrics/ });
    fireEvent.click(button);
    act(() => { form.current!.setFieldsValue({ surveyIdentifier: 'loaded', totalTrials: 7 }); });
    rerender(controls(false));
    act(() => { jest.advanceTimersByTime(1000); });
    expect(generate).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(generate).toHaveBeenLastCalledWith({ ...emptyAmpParams, surveyIdentifier: 'loaded', totalTrials: 7 });
    act(() => { form.current!.setFieldValue('surveyIdentifier', 'just-edited'); });
    expect(generate).toHaveBeenCalledTimes(1);
    fireEvent.click(button);
    expect(generate).toHaveBeenLastCalledWith({ ...emptyAmpParams, surveyIdentifier: 'just-edited', totalTrials: 7 });
    expect(generate).toHaveBeenCalledTimes(2);
    expect(click).toHaveBeenCalledTimes(2);
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe('spt-generator.qsf');
    act(() => { jest.runOnlyPendingTimers(); });
    expect(DownloadURL.revokeObjectURL).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
    window.URL = originalURL;
    jest.restoreAllMocks();
  }
});
