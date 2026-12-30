import { useState } from 'react';
import { uploadErrorMessage } from '../utils/imageUpload';

/** Runs one upload or removal at a time, and keeps its progress and error text. */
export default function useUploadJob(onUploadingChange) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const run = async (job) => {
    setBusy('Working…');
    onUploadingChange(true);
    setError('');
    try {
      await job();
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally {
      setBusy('');
      onUploadingChange(false);
    }
  };

  return { busy, error, run, setBusy };
}
