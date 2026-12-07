import { Form, Message, Space } from '@arco-design/web-react';
import { IconCloudDownload } from '@arco-design/web-react/icon';
import { useState } from 'react';
import type { AmpParams } from '../data/ampTypes';
import { generateBlob, generateQsfString } from '../data/generate';
import './bubblyButton.css';

export function QsfDownloadButton({ disabled }: { disabled?: boolean }) {
  const { form } = Form.useFormContext();
  const [isAnimating, setIsAnimating] = useState(false);

  function download() {
    try {
      // getFields includes settings in inactive tabs and unmounted editors.
      const settings = form.getFields() as AmpParams;
      const url = URL.createObjectURL(generateBlob(generateQsfString(settings)));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'spt-generator.qsf';
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        // Allow the browser to start reading the blob before releasing it.
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      setIsAnimating(true);
    } catch (error) {
      Message.error('Could not generate the QSF file. Check the experiment settings and try again.');
      console.error('QSF download failed', error);
    }
  }

  return (
    <button
      type='button'
      disabled={disabled}
      className={'bubbly-button' + (isAnimating ? ' animate' : '')}
      onClick={download}
      onAnimationEnd={() => setIsAnimating(false)}
    >
      <Space>
        <IconCloudDownload style={{ fontSize: '1.5em' }} />
        Generate Qualtrics qsf File
      </Space>
    </button>
  );
}
