import { HttpClient } from '@angular/common/http';
import { downloadBlob, buildExportFilename } from './file-download';
import AppSwal from './swal-theme';

// Shared GET-blob / POST-FormData mechanics for Export/Import buttons on master-data screens.
// Backend contract these assume (keep it identical across resources):
//   - GET  <url>          → streams an .xlsx blob
//   - POST <url> (field name "file") → { created, updated } on success, or 400 with
//     { message, errors: [{ row, message }] } for all-or-nothing validation failures
// NOTE: the reference ExampleController.importExcel returns { result: { imported } } and reads
// field name "fileExcel" — align the backend to this contract (or tweak here) before wiring.

export function exportExcel(http: HttpClient, url: string, filenameBase: string) {
  http.get(url, { responseType: 'blob' }).subscribe({
    next: (blob) => downloadBlob(blob, buildExportFilename(filenameBase, [], 'xlsx')),
    error: () => AppSwal.fire({ title: 'Error', text: 'Export failed', icon: 'error' }),
  });
}

export function importExcel(http: HttpClient, url: string, file: File, onSuccess: () => void) {
  const formData = new FormData();
  formData.append('file', file);
  http.post(url, formData).subscribe({
    next: (res: any) => {
      AppSwal.fire({
        title: 'Imported',
        text: `Created ${res.created}, updated ${res.updated}`,
        icon: 'success',
        timer: 1800,
        showConfirmButton: false,
      }).then(onSuccess);
    },
    error: (err) => {
      const errors = err.error?.errors;
      if (Array.isArray(errors)) {
        const html =
          '<ul style="text-align:left;max-height:16rem;overflow-y:auto">' +
          errors.map((e: any) => `<li>Row ${e.row}: ${e.message}</li>`).join('') +
          '</ul>';
        AppSwal.fire({ title: 'Import failed', html, icon: 'error' });
      } else {
        AppSwal.fire({ title: 'Error', text: err.error?.message || 'Import failed', icon: 'error' });
      }
    },
  });
}
