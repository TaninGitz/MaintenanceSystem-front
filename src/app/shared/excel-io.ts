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
    error: () => AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: 'Export ไม่สำเร็จ', icon: 'error' }),
  });
}

export function importExcel(http: HttpClient, url: string, file: File, onSuccess: () => void) {
  const formData = new FormData();
  formData.append('file', file);
  http.post(url, formData).subscribe({
    next: (res: any) => {
      AppSwal.fire({
        title: 'นำเข้าข้อมูลแล้ว',
        text: `เพิ่ม ${res.created} รายการ · แก้ไข ${res.updated} รายการ`,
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
        AppSwal.fire({ title: 'นำเข้าไม่สำเร็จ', html, icon: 'error' });
      } else {
        AppSwal.fire({ title: 'เกิดข้อผิดพลาด', text: err.error?.message || 'นำเข้าไม่สำเร็จ', icon: 'error' });
      }
    },
  });
}
