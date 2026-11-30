import Swal from 'sweetalert2';

// Preset SweetAlert2 instance — import THIS instead of Swal directly so every alert
// shares the same button colors/styling across the app.
const AppSwal = Swal.mixin({
  // mockup tokens (styles.css @theme): primary / muted
  confirmButtonColor: '#3056d3',
  cancelButtonColor: '#6b7389',
  confirmButtonText: 'ตกลง',
  cancelButtonText: 'ยกเลิก',
  buttonsStyling: true,
});

// Confirm dialog for destructive actions (ลบ): red confirm button — mockup token danger.
export const DangerSwal = AppSwal.mixin({
  icon: 'warning',
  showCancelButton: true,
  confirmButtonColor: '#b3261e',
  confirmButtonText: 'ลบ',
});

// Small toast, top-right, closes itself — feedback that must not block (sign in / out).
export const ToastSwal = AppSwal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000 });

export default AppSwal;
