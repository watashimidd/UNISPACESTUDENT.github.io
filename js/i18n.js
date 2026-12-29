(function () {
  'use strict';
  const KEY = 'unispace_language';
  const USER_CONTENT_SEL = '.tx-name,.note-card h3,.note-card h4,.note-card p,.todo-title,.task-title,.ce-title,.up-name,.ai-title,.tc-name,.nc-name,.ge-name,.ge-title,.g-name,.m-name,.group-pill,.member-chip,.chat-msg.user';
  function readStorage(key, fallback) {
    if (typeof window.safeStorageGet === 'function') return window.safeStorageGet(key, fallback);
    try { const v = localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeStorage(key, value) {
    if (typeof window.safeStorageSet === 'function') return window.safeStorageSet(key, value);
    try { localStorage.setItem(key, value); return true; } catch (e) { return false; }
  }
  const viToEn = {
    // Điều hướng, tài khoản & chung
    'Trang chủ': 'Home',
    'Quản lý chi tiêu': 'Smart Expense',
    'Lịch trình thông minh': 'Smart Schedule',
    'Liên hệ': 'Contact',
    'LIÊN HỆ': 'CONTACT',
    'Đổi theme': 'Change theme',
    'Mở UniBot': 'Open UniBot',
    'Tài khoản demo': 'Demo account',
    'Đăng nhập demo': 'Demo sign-in',
    'Đổi tên / đăng nhập': 'Change name / sign in',
    'Bộ sưu tập giao diện': 'Theme Gallery',
    'Đặt lại dữ liệu demo': 'Reset Demo Data',
    '↺ Đặt lại dữ liệu demo': '↺ Reset Demo Data',
    'Menu': 'Menu',
    'CHÀO MỪNG ĐẾN UNISPACE': 'WELCOME TO UNISPACE',
    'Đăng nhập': 'Sign in',
    'Chỉ cần nhập tên. Dữ liệu được lưu trên thiết bị này.': 'Just enter your name. Data is saved on this device.',
    'Tên của bạn': 'Your name',
    'Mật khẩu': 'Password',
    'Nhập tên hiển thị': 'Enter a display name',
    'Nhập mật khẩu': 'Enter a password',
    'Tiếp tục': 'Continue',
    'Người đi làm': 'Working professional',
    'Sinh viên': 'Student',
    'Vai trò': 'Role',
    // Tiêu đề trang & footer
    'UniSpace — Your Work Life, Organized': 'UniSpace — Your Work Life, Organized',
    'UniSpace — Your Work Life, Organized ': 'UniSpace — Your Work Life, Organized ',
    'UniSpace — Your Student Life, Organized': 'UniSpace — Your Student Life, Organized',
    'UniSpace — Trang chủ | Your Work Life, Organized': 'UniSpace — Dashboard | Your Work Life, Organized',
    'UniSpace — Trang chủ | Your Student Life, Organized': 'UniSpace — Dashboard | Your Student Life, Organized',
    'UniSpace — Liên hệ | Contact': 'UniSpace — Personal Contact',
    'UniSpace — Smart Expense | Quản lý thu chi': 'UniSpace — Smart Expense | Money management',
    'UniSpace — Smart Schedule | Quản lý lịch trình': 'UniSpace — Smart Schedule | Calendar',
    'Đồ án Thiết kế Web • Dữ liệu demo giả lập • Lưu trữ bằng localStorage': 'Web Design project • Fictional demo data • Stored in localStorage',
    // Liên hệ
    'Các cách liên hệ': 'Ways to contact me',
    'Gọi điện': 'Call',
    'Sao chép SĐT': 'Copy phone number',
    'Liên hệ cá nhân': 'Personal contact',
    'Mình luôn sẵn sàng kết nối và trao đổi với bạn.': 'I’m always happy to connect and chat with you.',
    'Hotline': 'Hotline',
    'Email': 'Email',
    'Lương Thị Mai Linh': 'Lương Thị Mai Linh',
    'Gọi cho mình': 'Call me',
    'Gửi email': 'Send email',
    'Facebook': 'Facebook',
    'Sao chép số điện thoại': 'Copy phone number',
    'Đã sao chép số điện thoại.': 'Phone number copied.',
    'Có thắc mắc hay góp ý về UniSpace?': 'Questions or feedback about UniSpace?',
    'Thành viên nhóm thực hiện UniSpace': 'UniSpace project contributor',
    'Thông tin liên hệ cá nhân': 'Personal contact information',
    'UniSpace được xây dựng bằng HTML, CSS và JavaScript thuần.': 'UniSpace is built with HTML, CSS, and vanilla JavaScript.',
    // Dashboard & Quick Actions
    'Tổng quan tài chính': 'Financial Overview',
    'Tổng quan công việc': 'Work Overview',
    'Tổng quan học tập': 'Study Overview',
    'Sự kiện sắp tới': 'Upcoming Events',
    'Năng suất': 'Productivity',
    'Quản lý ghi chú': 'Note Manager',
    'Máy tính thông minh': 'Smart Calculator',
    'Máy tính': 'Calculator',
    'Thêm giao dịch': 'Add Transaction',
    'Thêm lịch': 'Add Schedule',
    'Thêm công việc': 'Add Task',
    'Thêm ghi chú': 'Add Note',
    '+ Thêm ghi chú': '+ Add Note',
    'Chi tiêu nhóm': 'Group Expense',
    'Mở máy tính': 'Open Calculator',
    'Chia tiền nhanh': 'Quick split',
    'cuộc hẹn hôm nay': 'meetings today',
    'buổi học hôm nay': 'classes today',
    'việc cần làm': 'tasks to do',
    'Số dư:': 'Balance:',
    'Chi tiết →': 'Details →',
    'Xem tất cả →': 'View all →',
    'Mở Schedule →': 'Open Schedule →',
    'Truy cập nhanh Schedule': 'Open Schedule',
    'Tạo nhanh': 'Quick add',
    'Mở rộng': 'Expand',
    'Xem tất cả': 'View all',
    'Xem chi tiết': 'View details',
    'Thêm mới': 'Add new',
    'Quay lại': 'Back',
    'Mở lịch họp': 'Open your schedule',
    'Mở lịch học': 'Open your class schedule',
    'Mở danh sách công việc': 'Open your task list',
    'Mở quản lý chi tiêu': 'Open expense management',
    // Tài chính & Ngân sách
    'Quản lý thu chi thông minh — tiêu tiền có kế hoạch, chủ động mỗi ngày.': 'Smart money management — plan your spending and stay proactive every day.',
    'Quản lý thu chi thông minh — tiêu tiền có kế hoạch, sinh viên vẫn sống chill.': 'Smart money management — plan your spending and enjoy student life worry-free.',
    'Tổng số dư hiện tại': 'Current balance',
    'Số dư hiện tại': 'Current balance',
    'Tổng số dư': 'Total balance',
    'Thu tháng này': 'Income this month',
    'Chi tháng này': 'Expenses this month',
    'Thu nhập tháng này': 'Income this month',
    'Chi tiêu tháng này': 'Expenses this month',
    'Tổng thu nhập tháng này': 'Income this month',
    'Tổng chi tiêu tháng này': 'Expenses this month',
    'Tổng thu': 'Total income',
    'Tổng thu nhập': 'Total income',
    'Tổng chi': 'Total expenses',
    'Tổng chi tiêu': 'Total expenses',
    'Ngân sách còn lại': 'Budget remaining',
    'Ngân sách tháng này': 'Monthly budget',
    'Ngân sách tháng': 'Monthly budget',
    'Ngân sách theo tháng': 'Monthly budgets',
    'Quản lý ngân sách': 'Manage budgets',
    'Thêm ngân sách': 'Add budget',
    'Không có ngân sách': 'No budget set',
    'Chưa đặt ngân sách': 'No budget set',
    'Chưa có ngân sách nào.': 'No budgets yet.',
    'Đã dùng': 'Used',
    'Đã chi': 'Spent',
    'Còn ngân sách': 'Budget left',
    'Số tiền còn lại': 'Remaining amount',
    'Giao dịch gần đây': 'Recent transactions',
    'Số giao dịch': 'Transactions',
    'Tổng giao dịch': 'Total transactions',
    'Chưa có giao dịch nào': 'No transactions yet',
    'Không có giao dịch nào': 'No transactions found',
    'Tháng này chưa có giao dịch nào.': 'No transactions this month.',
    'Hãy thêm giao dịch đầu tiên của bạn!': 'Add your first transaction!',
    'Chi tiêu nhiều nhất:': 'Top spending category:',
    'Tháng này bạn chưa chi tiêu cho danh mục nào.': 'No spending recorded this month.',
    'Sửa giao dịch': 'Edit transaction',
    'Lưu giao dịch': 'Save transaction',
    'Thêm giao dịch mới': 'Add transaction',
    'Tên giao dịch': 'Transaction name',
    'Số tiền': 'Amount',
    'Khoảng thời gian báo cáo': 'Report time range',
    'Không còn việc nào. Tuyệt vời!': 'No remaining tasks. Awesome!',
    'Chưa có công việc nào — hãy thêm việc đầu tiên!': 'No tasks yet — add your first one!',
    'Chưa có ghi chú nào': 'No notes yet',
    'Chưa có chi tiêu': 'No expenses yet',
    'Chưa có chi tiêu tháng này.': 'No expenses this month.',
    'Không tìm thấy giao dịch': 'No transactions found',
    'Thử thay đổi bộ lọc hoặc thêm giao dịch mới nhé!': 'Try changing the filter or adding a new transaction!',
    'Chưa đặt ngân sách tháng này': 'No budgets set for this month',
    'Chưa có nhóm nào': 'No groups yet',
    'Tạo nhóm để chia tiền với bạn bè — đi chơi, ăn uống, làm đồ án...': 'Create a group to split expenses with friends — trips, dining, projects...',
    'Không có sự kiện nào': 'No events yet',
    'Chưa có công việc': 'No tasks yet',
    'Tìm thấy': 'Found',
    'dòng dữ liệu —': 'data row(s) —',
    'dòng —': 'row(s) —',
    'mục —': 'item(s) —',
    'Trạng thái': 'Status',
    'Tên sự kiện / Công việc': 'Event / Task Name',
    'Địa điểm / Dự án': 'Location / Project',
    'Trùng lặp': 'Duplicate',
    'Thiếu tên giao dịch': 'Missing transaction name',
    'Số tiền không hợp lệ': 'Invalid amount',
    'Ngày không hợp lệ (dùng dd/mm/yyyy)': 'Invalid date (use dd/mm/yyyy)',
    'Thiếu tên công việc': 'Missing task name',
    'Thiếu tên sự kiện': 'Missing event name',
    'Ngày không hợp lệ': 'Invalid date',
    'Giờ không hợp lệ (dùng HH:MM)': 'Invalid time (use HH:MM)',
    'Giờ kết thúc phải sau giờ bắt đầu': 'End time must be after start time',
    'Loại giao dịch': 'Transaction type',
    'Chi tiết giao dịch': 'Transaction details',
    'Quản lý danh mục': 'Manage categories',
    'Thêm danh mục': 'Add category',
    'Chưa có danh mục nào.': 'No categories yet.',
    'Không có danh mục': 'No category',
    'Ngày giao dịch': 'Date',
    'Ghi chú thêm (không bắt buộc)': 'Optional note',
    'Tags (cách nhau bằng dấu phẩy)': 'Tags (comma-separated)',
    'VD: bạn bè, công việc': 'e.g. friends, work',
    'VD: bạn bè, học tập': 'e.g. friends, study',
    'Ví / tài khoản': 'Wallet / account',
    'Ví / Tài khoản': 'Wallet / Account',
    'Ví & số dư': 'Wallets & balances',
    'Tên ví': 'Wallet name',
    'Thêm ví': 'Add wallet',
    'Ví mặc định': 'Default wallet',
    'Đặt làm mặc định': 'Set as default',
    'Số dư': 'Balance',
    'Ví dụ: Tiền mặt, MBbank...': 'e.g. Cash, MBbank...',
    'Vui lòng nhập tên ví.': 'Enter a wallet name.',
    'Ví này đã tồn tại.': 'This wallet already exists.',
    'Đã thêm ví.': 'Wallet added.',
    'Đã cập nhật ví mặc định.': 'Default wallet updated.',
    'Thu nhập': 'Income',
    'Chi tiêu': 'Expense',
    'Báo cáo': 'Reports',
    'Thu & Chi theo tháng': 'Income & expenses by month',
    'Dòng tiền theo thời gian': 'Cash flow over time',
    'Chi tiêu theo danh mục': 'Expenses by category',
    'Chi tiêu theo tháng': 'Monthly expenses',
    // Danh mục mặc định (Work + Student)
    'Đi lại': 'Transport',
    'Tiện ích': 'Utilities',
    'Phụ cấp': 'Allowance',
    'Thu nhập khác': 'Other income',
    'Chi tiêu khác': 'Other expense',
    // Chia tiền nhóm
    'Chia tiền nhóm': 'Group expenses',
    'Chi tiết nhóm': 'Group details',
    'Thành viên': 'Members',
    'Bảng đối soát công nợ': 'Balance settlement',
    'Gợi ý thanh toán tối ưu': 'Suggested settlements',
    'Các khoản chi chung': 'Shared expenses',
    'Tạo nhóm mới': 'Create a group',
    'Thêm khoản chi chung': 'Add shared expense',
    'Thêm khoản chi': 'Add expense',
    'Xóa nhóm': 'Delete group',
    'Chia đều': 'Split equally',
    'Người trả': 'Paid by',
    'Người tham gia': 'Participants',
    'Số tiền mỗi người': 'Amount per person',
    'Chưa thanh toán': 'Unpaid',
    'Đã thanh toán': 'Paid',
    'Đối soát': 'Settlement',
    // Lịch trình (Work + Student)
    'Cuộc họp, deadline, công việc — tất cả trong một nơi. Kéo thả để đổi giờ, bấm vào ô trống để tạo sự kiện.': 'Meetings, deadlines, and tasks — all in one place. Drag to reschedule or click an empty slot to add an event.',
    'Lịch học, deadline, công việc — tất cả trong một nơi. Kéo thả để đổi giờ, bấm vào ô trống để tạo sự kiện.': 'Classes, deadlines, and tasks — all in one place. Drag to reschedule or click an empty slot to add an event.',
    'Cuộc hẹn tiếp theo': 'Next meeting',
    'Môn học tiếp theo': 'Next class',
    'Lịch hẹn hôm nay': "Today's meetings",
    'Lịch học hôm nay': "Today's classes",
    'Lịch trình hôm nay': "Today's schedule",
    'Lịch của tôi': 'My schedule',
    'Việc cần làm & Deadline': 'Tasks & deadlines',
    'Tiến độ công việc': 'Work progress',
    'Tiến độ học tập': 'Study progress',
    'Deadline sắp tới': 'Upcoming deadlines',
    'Hôm nay không có lịch họp': 'No meetings today',
    'Hôm nay không có lịch học': 'No classes today',
    'Đã xong toàn bộ lịch hôm nay': 'All done for today',
    'Hôm nay không có lịch họp. Nghỉ ngơi hoặc ôn bài nhẹ nhàng nhé!': 'No meetings today. Take a break or do a little review!',
    'Hôm nay không có lịch học. Nghỉ ngơi hoặc ôn bài nhẹ nhàng nhé!': 'No classes today. Take a break or do a little review!',
    'Không có lịch hôm nay': 'No events today',
    'Tận hưởng ngày nghỉ hoặc ôn bài nhẹ nhàng nhé!': 'Enjoy your day off or do a little review!',
    'Ngày hôm nay trống trải': 'Your day is clear',
    'Thêm lịch trình mới để ngày thêm ý nghĩa!': 'Add an event to make the day meaningful!',
    'Chưa có sự kiện sắp tới': 'No upcoming events',
    'Tạo lịch trình mới trong Smart Schedule nhé!': 'Create an event in Smart Schedule!',
    'Không có sự kiện nào.': 'No events.',
    'Chưa có địa điểm': 'No location specified',
    'Cuộc họp': 'Meeting',
    'Lịch học': 'Class',
    'Việc cần nộp': 'Deliverable',
    'Bài tập': 'Assignment',
    'Lịch hẹn': 'Appointment',
    'Thi cử': 'Exam',
    'Cá nhân': 'Personal',
    'Sự kiện nhóm': 'Group event',
    'Sự kiện': 'Event',
    'sự kiện': 'events',
    'Tạo sự kiện': 'Create event',
    'Thêm sự kiện': 'Add event',
    'Thêm lịch trình mới': 'Add an event',
    'Chỉnh sửa sự kiện': 'Edit event',
    'Lưu sự kiện': 'Save event',
    'Xóa sự kiện': 'Delete event',
    'Chi tiết sự kiện': 'Event details',
    'Tên sự kiện': 'Event title',
    'Loại sự kiện': 'Event types',
    'Địa điểm': 'Location',
    'Mô tả': 'Description',
    'Ngày': 'Date',
    'Tuần': 'Week',
    'Tháng': 'Month',
    'Agenda': 'Agenda',
    'Bắt đầu': 'Start',
    'Kết thúc': 'End',
    'Giờ bắt đầu': 'Start time',
    'Giờ kết thúc': 'End time',
    'Cả ngày': 'All day',
    'Nhắc nhở': 'Reminder',
    'Nhắc nhở trước': 'Remind me',
    'Không nhắc': 'No reminder',
    'Màu sự kiện': 'Event color',
    'Không lặp lại': 'Does not repeat',
    'Hằng ngày': 'Daily',
    'Hằng tuần': 'Weekly',
    'Hằng tháng': 'Monthly',
    'Hằng năm': 'Yearly',
    'Tùy chỉnh ngày trong tuần': 'Custom weekdays',
    'Chọn các thứ lặp lại': 'Repeat on weekdays',
    'Sự kiện lặp sẽ được tạo sẵn cho 12 tuần tới để hiển thị trên lịch.': 'Recurring events are generated for the next 12 weeks.',
    'Kéo thả sự kiện để đổi thời gian.': 'Drag and drop events to reschedule.',
    'Giữ Ctrl và kéo ngày này sang ngày khác để sao chép lịch cả ngày': 'Hold Ctrl and drag this date to another day to copy its schedule.',
    'Giữ Ctrl rồi kéo tiêu đề ngày sang ngày khác để sao chép toàn bộ lịch trong ngày (kèm giờ, màu, nhắc nhở, địa điểm, mô tả và công việc).': 'Hold Ctrl and drag a day heading to another date to copy the full day schedule, including times, colors, reminders, locations, descriptions, and tasks.',
    // Task & Năng suất
    'Task Manager': 'Task Manager',
    'Tạo task': 'Create task',
    'Tên công việc': 'Task name',
    'Lưu công việc': 'Save task',
    'Chưa có công việc nào.': 'No tasks yet.',
    'Deadline': 'Deadline',
    'Mức ưu tiên': 'Priority',
    'Thấp': 'Low',
    'Trung bình': 'Medium',
    'Cao': 'High',
    'Gắn với dự án': 'Project',
    'Gắn với môn học': 'Subject',
    'Dự án': 'Project',
    'Môn học': 'Subject',
    'Đã hoàn thành công việc': 'Tasks completed',
    'Không còn việc nào. Tuyệt vời! ': 'Nothing left to do. Great job! ',
    'Không có deadline nào. Tuyệt vời! ': 'No upcoming deadlines. Great! ',
    'Chưa có việc nào hoàn thành gần đây.': 'No recently completed tasks.',
    'Vừa hoàn thành gần đây': 'Recently completed',
    'Đã xong': 'Done',
    'Còn lại': 'Remaining',
    'hoàn thành': 'complete',
    'Hoàn thành': 'Complete',
    'Chưa hoàn thành': 'Incomplete',
    'Đã hoàn thành': 'Completed',
    'Còn': 'Due in',
    'Quá hạn': 'Overdue',
    'Bạn đã hoàn thành nhiệm vụ. ': 'Task completed. ',
    'Đã hoàn thành nhiệm vụ! ': 'Task completed! ',
    // Ghi chú & Câu nói
    'Chỉnh sửa ghi chú': 'Edit note',
    'Lưu ghi chú': 'Save note',
    'Tiêu đề': 'Title',
    'Nội dung': 'Content',
    'Màu giấy nhớ': 'Note color',
    'Bấm "Thêm ghi chú" để ghi lại ý tưởng của bạn.': 'Click "Add Note" to save an idea.',
    'Chia sẻ câu nói': 'Share a quote',
    'Câu nói của bạn': 'Your quote',
    'Câu nói sẽ được lưu trên trình duyệt này và hiển thị trong lời chào.': 'Your quote will be saved in this browser and shown in the welcome message.',
    'Gửi câu nói': 'Submit quote',
    'Cố lên, từng bước nhỏ mỗi ngày!': 'Keep going—small steps every day!',
    'Yay! Bạn đã hoàn thành tất cả nhiệm vụ. Xuất sắc!': 'You completed every task. Excellent work!',
    'Đừng quên nghỉ ngơi để nạp lại năng lượng.': 'Remember to rest and recharge.',
    'Làm từng việc một, chắc từng bước.': 'One task at a time, steady progress.',
    'Deadline đang đến gần, cố lên nhé!': 'Deadlines are coming up. Keep going!',
    // Máy tính
    'Mẹo: bấm': 'Tip: press',
    'để nhân nhanh': 'to quickly multiply by',
    'để nhân nhanh 1.000 — ví dụ': 'to quickly multiply by 1,000 — for example',
    'Máy tính đã sẵn sàng! Bấm k để nhân 1.000.': 'Calculator ready! Press k to multiply by 1,000.',
    // Bộ lọc, thời gian, hành động & Excel
    'Tất cả': 'All',
    'Tất cả loại': 'All types',
    'Tất cả danh mục': 'All categories',
    'Tìm kiếm': 'Search',
    'Tìm giao dịch...': 'Search transactions...',
    'Lọc': 'Filter',
    'Mọi thời gian': 'Any time',
    'Hôm nay': 'Today',
    'Ngày mai': 'Tomorrow',
    'Tuần này': 'This week',
    'Tuần trước': 'Last week',
    'Tuần sau': 'Next week',
    'Tháng này': 'This month',
    'Năm nay': 'This year',
    '7 ngày qua': 'Last 7 days',
    '30 ngày qua': 'Last 30 days',
    '90 ngày qua': 'Last 90 days',
    'Thứ 2': 'Mon',
    'Thứ 3': 'Tue',
    'Thứ 4': 'Wed',
    'Thứ 5': 'Thu',
    'Thứ 6': 'Fri',
    'Thứ 7': 'Sat',
    'Chủ nhật': 'Sun',
    'Chủ Nhật': 'Sun',
    'Thêm': 'Add',
    'Lưu': 'Save',
    'Lưu thay đổi': 'Save changes',
    'Cập nhật': 'Update',
    'Tạo mới': 'Create',
    'Hủy': 'Cancel',
    'Xóa': 'Delete',
    'Sửa': 'Edit',
    'Chỉnh sửa': 'Edit',
    'Sao chép': 'Duplicate',
    'Đóng': 'Close',
    'Xác nhận': 'Confirm',
    'Tải xuống': 'Download',
    'Import': 'Import',
    'Xem trước dữ liệu Import': 'Import data preview',
    'Xác nhận Import': 'Confirm import',
    'Chọn một file Excel': 'Select an Excel file',
    'Chọn file': 'Choose file',
    'Chọn danh mục': 'Select category',
    'Chọn loại': 'Select type',
    'Chọn ngày': 'Select date',
    'Nhập tên': 'Enter a name',
    'Nhập số tiền': 'Enter an amount',
    'Nhập ghi chú': 'Enter a note',
    // Placeholders & Thông báo
    'Chào mừng trở lại!': 'Welcome back!',
    'Xin chào!': 'Hello!',
    'Bạn có thể chỉnh sửa trước khi lưu.': 'You can edit this before saving.',
    'Bạn có thể nhập tiếng Việt hoặc tiếng Anh trong UniBot.': 'You can message UniBot in Vietnamese or English.',
    'VD: Ăn trưa, Mua sách...': 'e.g. Lunch, books...',
    'VD: Họp ABC, Họp nhóm...': 'e.g. Meeting ABC, group meeting...',
    'VD: Học ABC, Họp nhóm...': 'e.g. Subject ABC, group meeting...',
    'VD: Phòng B2-305': 'e.g. Room B2-305',
    'VD: Chuẩn bị tài liệu họp': 'e.g. Prepare meeting slides',
    'VD: Ôn thi môn ABC': 'e.g. Study for Subject ABC',
    'VD: Web Design': 'e.g. Web Design',
    'Lỗi': 'Error',
    'Đang tải...': 'Loading...',
    'Không có dữ liệu': 'No data available',
    'Không tìm thấy kết quả': 'No results found',
    'Không có kết quả phù hợp': 'No matching results',
    'Đã lưu thành công!': 'Saved successfully!',
    'Đã xóa thành công!': 'Deleted successfully!',
    'Lưu thành công': 'Saved successfully',
    'Thao tác thành công': 'Action completed successfully',
    'Vui lòng nhập tiêu đề ghi chú!': 'Please enter a note title!',
    'Vui lòng điền đủ thông tin lịch trình!': 'Please complete all event details!',
    'Đã xóa ghi chú.': 'Note deleted.',
    'Đã cập nhật ghi chú!': 'Note updated!',
    'Yay! Đã thêm ghi chú mới.': 'Note added!',
    'Yay! Đã thêm khoản thu mới.': 'Income added!',
    'Đã thêm giao dịch chi tiêu.': 'Expense added.',
    'Vui lòng điền đủ tên, số tiền và ngày!': 'Please enter a name, amount, and date.',
    'Vui lòng nhập tên công việc và deadline!': 'Please enter a task name and deadline.',
    'Yay! Bạn đã thêm một nhiệm vụ mới.': 'Task added!',
    'Vui lòng nhập tên và mật khẩu để tiếp tục.': 'Enter your name and password to continue.',
    'Không thể lưu tên trong trình duyệt. Vui lòng kiểm tra cài đặt lưu trữ.': 'Could not save your name in this browser. Please check your browser storage settings.',
    'Vui lòng nhập câu nói trước khi gửi.': 'Please enter a quote before submitting.',
    'Không thể lưu câu nói trong trình duyệt. Hãy kiểm tra bộ nhớ trình duyệt rồi thử lại.': 'Could not save your quote in this browser. Check the browser storage settings and try again.',
    'Không thể tải câu nói đã lưu trong trình duyệt.': 'Saved quotes could not be loaded from this browser.',
    'Đã thêm câu nói của bạn!': 'Your quote was added!',
    // Nâng cấp giao diện đa lứa tuổi & trợ năng
    "Cỡ chữ hiển thị": "Text size",
    "Tương phản cao": "High contrast",
    "Theme Gallery & Hiển thị": "Theme Gallery & Display",
    "Chọn giao diện màu sắc, cỡ chữ và độ tương phản phù hợp nhất với mắt bạn — hệ thống sẽ tự động lưu lại.": "Choose the color theme, text size, and contrast most comfortable for your eyes — saved automatically.",
    "Sáng, trung tính, tối giản, dễ đọc": "Bright, neutral, minimal, easy to read",
    "Tối giản, dịu mắt khi làm việc ban đêm": "Minimal dark tone, gentle at night",
    "Kem sữa, caramel ấm áp, thư giãn": "Warm cream and caramel tones",
    "Xanh lá tự nhiên, hài hòa, dễ chịu": "Fresh natural greens, gentle on the eyes",
    "Đã bật chế độ tương phản cao.": "High contrast mode enabled.",
    "Đã tắt chế độ tương phản cao.": "High contrast mode disabled.",
    "Sao chép lịch ngày": "Copy day schedule",
    "Sao chép toàn bộ sự kiện và công việc từ ngày nguồn sang ngày đích mà không cần kéo thả.": "Copy all events and tasks from the source date to the target date without dragging.",
    "Ngày nguồn": "Source date",
    "Ngày đích": "Target date",
    "Sao chép ngay": "Copy now",
    "Ngày đích phải khác ngày nguồn!": "Target date must be different from source date!",
    "+ Thêm giao dịch": "+ Add transaction",
    "+ Thêm lịch trình": "+ Add schedule",
    "+ Thêm công việc": "+ Add task",
    "+ Tạo sự kiện": "+ Create event",
    "+ Thêm ngân sách": "+ Add budget",
    "+ Thêm danh mục": "+ Add category",
    "+ Tạo nhóm mới": "+ Create new group",
    "+ Thêm khoản chi chung": "+ Add group expense",
    "Mẫu chi tiêu": "Expense sample",
    "Mẫu tạo lịch": "Schedule sample",
    "Hướng dẫn": "Help",
    "Hệ thống sẽ cảnh báo khi bạn chi đạt 80% và khi vượt hạn mức.": "Alerts appear when you reach 80% or exceed your budget limit.",
    "Chọn \"Chia đều\" cho nhanh, hoặc chia theo tỷ lệ / số tiền riêng từng người.": "Choose \"Split equally\" for speed, or split by ratio / custom amounts per person.",
    "Tận hưởng ngày nghỉ hoặc thêm lịch mới cho hôm nay nhé!": "Enjoy your free time or add a new event for today!",
    "Tạo lịch trình mới để không bỏ lỡ cuộc hẹn nào nhé!": "Create a new event so you never miss an appointment!",
    "Ghi lại ý tưởng, danh sách cần nhớ hoặc thông tin quan trọng.": "Jot down ideas, checklists, or important notes.",
    "Thêm việc đầu tiên để theo dõi tiến độ nhé!": "Add your first task to track your progress!",
    "Tạo sự kiện mới để bắt đầu sắp xếp lịch trình nhé!": "Create a new event to start organizing your schedule!",
    "Đặt hạn mức chi tiêu theo từng danh mục để kiểm soát ví dễ dàng hơn.": "Set spending limits per category to stay in control of your budget.",
    "Thêm danh mục đầu tiên để phân loại thu chi rõ ràng nhé!": "Add your first category to keep your finances clearly organized!",
    "Thêm khoản chi chung để hệ thống tự tính số tiền cần chuyển.": "Add a shared expense to automatically calculate who owes whom.",
    "Gửi câu hỏi, góp ý hoặc báo lỗi — mình sẽ phản hồi sớm nhất qua email của bạn.": "Send questions, feedback, or bug reports — I will reply to your email as soon as possible.",
    "Nhập họ và tên": "Enter your full name",
    "Gửi góp ý": "Send feedback",
    "Gửi email nhanh": "Quick Email",
    "Gửi tin nhắn trực tiếp qua EmailJS đến 25816006@student.hcmute.edu.vn.": "Send a direct message via EmailJS to 25816006@student.hcmute.edu.vn.",
    "VD: Trao đổi về UniSpace / Góp ý": "e.g., About UniSpace / Feedback",
    "Mở app email": "Open email app",
    "NGUỒN THAM KHẢO": "REFERENCES",
    "Nguồn cảm hứng & tham khảo": "Inspiration & References",
    "UniSpace tham khảo trải nghiệm quản lý chi tiêu và lịch trình từ các ứng dụng sau.": "UniSpace draws inspiration for expense tracking and scheduling from the following apps.",
    "Cảm hứng cho Smart Expense & Smart Schedule": "Inspiration for Smart Expense & Smart Schedule",
    "Tham khảo ý tưởng quản lý thu chi (Smart Expense)": "Expense tracking reference (Smart Expense)",
    "Tham khảo ý tưởng lịch trình & kế hoạch (Smart Schedule)": "Schedule & planner reference (Smart Schedule)",
    "Xóa toàn bộ dữ liệu": "Clear All Data",
    "Xóa ví": "Delete wallet",
    "Chưa có dữ liệu chi tiêu tháng này": "No expense data this month",
    "Thêm giao dịch chi tiêu để xem biểu đồ phân bổ theo danh mục.": "Add an expense transaction to view the category breakdown chart.",
    "Thêm nhanh": "Quick add",
    "Lịch trình sắp tới": "Upcoming schedule",
    "Bạn là": "You are",
    "Thêm lịch trình": "Add Schedule",
    "Loại": "Type",
    "Lưu lịch trình": "Save schedule",
    "Họ tên": "Full name",
    "Email của bạn": "Your email",
    "Chủ đề": "Subject",
    "Gửi": "Send",
    "Đánh dấu hoàn thành": "Mark as completed",
    "Nguồn tham khảo": "References",
    "Điều hướng chính": "Main navigation",
    "Menu di động": "Mobile menu",
    "Điều hướng đáy": "Bottom navigation",
    "Bộ lọc và lịch nhỏ": "Filters and mini calendar",
    "Quản lý công việc": "Task Manager",
    "Lưới lịch trình": "Schedule grid",
    "Lọc theo loại giao dịch": "Filter by transaction type",
    "Lọc theo danh mục": "Filter by category",
    "Lọc theo thời gian": "Filter by time",
    "Trước": "Previous",
    "Sau": "Next",
    "Viết câu nói truyền cảm hứng...": "Write an inspiring quote...",
    "Tiêu đề ghi chú": "Note title",
    "Viết điều bạn muốn ghi nhớ...": "Write something you want to remember...",
    "Viết nội dung bạn muốn trao đổi...": "Write your message...",
    "Trợ lý nhập liệu nhanh của bạn": "Your quick entry assistant",
    "Lịch hôm nay": "Today's schedule",
    "Nhập tin nhắn... (VD: Ăn trưa 35k #ăn uống)": "Type a message... (e.g., Lunch 35k #food)",
    "Xin chào! Mình là UniBot. Bạn có thể nhắn cho mình kiểu:\n• \"Ăn trưa 35k #ăn uống\" — để ghi chi tiêu\n• \"Họp A = thứ 3/17h00-18h00, thứ 4/13h00-16h00\" — để tạo lịch họp\n• Gõ /help để xem tất cả lệnh nhé!": "Hi! I'm UniBot. You can message me like:\n• \"Lunch 35k #food\" — to log an expense\n• \"Meeting A = Tue/17:00-18:00, Wed/13:00-16:00\" — to create events\n• Type /help to see all commands!",
    "Tất cả thời gian": "All time",
    "Chi hôm nay": "Spent today",
    "Chi tuần này": "Spent this week",
    "7 ngày gần nhất": "Last 7 days",
    "Chi tiêu nhiều nhất": "Top spending",
    "giao dịch": "transactions",
    "Ròng:": "Net:",
    "Tổng ngân sách": "Total budget",
    "Group Expense — Chia tiền nhóm": "Group Expense — Split Bills",
    "Mở →": "Open →",
    "chuyển": "pays",
    "Danh mục chi tiêu": "Expense category",
    "Giới hạn (₫)": "Limit (₫)",
    "Lưu ngân sách": "Save budget",
    "Tên danh mục": "Category name",
    "Màu sắc": "Color",
    "Lưu danh mục": "Save category",
    "Tạo nhóm chia tiền": "Create Expense Group",
    "Tên nhóm": "Group name",
    "Thành viên (mỗi tên một dòng)": "Members (one per line)",
    "Tạo nhóm": "Create group",
    "Tên khoản chi": "Expense title",
    "Người thanh toán": "Paid by",
    "Cách chia": "Split method",
    "Chia theo tỷ lệ": "Split by ratio",
    "Chia theo số tiền tùy chỉnh": "Split by custom amounts",
    "Nhập tỷ lệ / số tiền cho từng người": "Enter ratio / amount for each member",
    "Lưu khoản chi": "Save expense",
    "Tìm theo tên, ghi chú, tag...": "Search by name, note, wallet, tag...",
    "Xóa thành viên": "Remove member",
    "Tên thành viên mới...": "New member name...",
    "VD: Ăn uống": "e.g., Food & Dining",
    "VD: Nhóm dự án": "e.g., Project Team",
    "VD: Ăn tối, Mua đồ dùng chung...": "e.g., Dinner, Shared supplies...",
    "Phím tắt:": "Shortcuts:",
    "tạo sự kiện •": "create event •",
    "về hôm nay •": "go to today •",
    "đổi chế độ xem •": "switch view •",
    "đóng cửa sổ.\n          Kéo thả sự kiện để đổi thời gian. Giữ": "close modal. Drag & drop events to reschedule. Hold",
    "rồi kéo tiêu đề ngày sang ngày khác để sao chép toàn bộ lịch trong ngày (kèm giờ, màu, nhắc nhở, địa điểm, mô tả và công việc).": "and drag a day header to another day to copy the full day schedule (including times, color, reminder, location, description, and tasks).",
    "+ Thêm": "+ Add",
    "Sự kiện cả ngày": "All-day event",
    "5 phút": "5 minutes",
    "15 phút": "15 minutes",
    "30 phút": "30 minutes",
    "1 giờ": "1 hour",
    "1 ngày": "1 day",
    "Trước 5 phút": "5 minutes before",
    "Trước 15 phút": "15 minutes before",
    "Trước 30 phút": "30 minutes before",
    "Trước 1 giờ": "1 hour before",
    "Trước 1 ngày": "1 day before",
    "VD: Họp A học thứ 3 và thứ 4 hằng tuần — chọn T3 và T4.": "e.g., Weekly meeting on Tue & Wed — select Tue and Wed.",
    "Chuỗi lặp:": "Recurring series:",
    "Tìm sự kiện...": "Search events...",
    "Thêm ghi chú cho sự kiện...": "Add notes for this event...",
    "Thành phố Đồng Nai": "Dong Nai City",
    "Kỹ năng": "Skills",
    "Ngoại ngữ": "Languages",
    "Tiếng trung": "Chinese",
    "Tiếng anh": "English",
    "Mục tiêu nghề nghiệp": "Career Objective",
    "Trau dồi thêm kinh nghiệm để ứng dụng được kiến thức cả hai ngành học": "Gain practical experience applying knowledge from both fields of study",
    "Website quản lý chi tiêu và lịch trình, viết bằng HTML5, CSS, JavaScript Vanilla.": "Personal expense and schedule management web app built with vanilla HTML5, CSS, and JavaScript.",
    "Trường đại học công nghệ kĩ thuật (HCMUTE) - năm 2 ngành công nghệ hóa thực phẩm": "HCMC University of Technology and Education (HCMUTE) — Year 2, Food Chemical Engineering",
    "(Không tải được thư viện biểu đồ — cần kết nối mạng để xem biểu đồ. Số liệu vẫn đầy đủ trong các mục khác.)": "(Chart library unavailable offline — connect to the internet to view charts. All numbers remain available in other sections.)",
    "Khách\nMinh Anh\nTuấn Kiệt": "Guest\nMinh Anh\nTuan Kiet",
    "Trau dồi thêm kinh nghiệm để ứng dụng được kiến thức cả hai ngành học vào thực tế, hoàn thành tốt các mục tiêu cá nhân và tạo ra sản phẩm hữu ích.": "Gain practical experience applying knowledge from both fields of study, achieve personal goals, and build useful products.",
    "Website quản lý chi tiêu và lịch trình, viết bằng HTML5, CSS, JavaScript thuần.": "Personal expense and schedule management web app built with vanilla HTML5, CSS, and JavaScript.",
    "Học vấn": "Education",
    "Trường cao đẳng kĩ thuật công nghệ đồng nai - năm 2 ngành công nghệ thông tin": "Dong Nai Technology College — Year 2, Information Technology",
    "Trường đại học công nghệ kĩ thuật (HCMUTE) - năm 2 ngành công nghệ hóa học": "HCMC University of Technology and Education (HCMUTE) — Year 2, Chemical Engineering",
    "In / Lưu PDF": "Print / Save PDF",
    "Ảnh đính kèm (tùy chọn)": "Attached images (optional)",
    "Tối đa 3 ảnh (PNG, JPG, WebP)": "Up to 3 images (PNG, JPG, WebP)",
    'Tên': 'Name',
    'Nhập tin nhắn cho UniBot': 'Type a message for UniBot',
    'Nhập qua UniBot': 'Added via UniBot',
    'Tạo qua UniBot': 'Created via UniBot',
    'Tự sinh định kỳ qua UniBot': 'Auto-logged recurring via UniBot',
    'Nhập hàng loạt qua UniBot': 'Batch added via UniBot',
    'Trợ lý nhập liệu & tra cứu nhanh': 'Quick entry & smart assistant',
    'Xóa lịch sử chat': 'Clear chat history',
    'Gợi ý lệnh': 'Command suggestions',
    'Mẫu thu/chi': 'Expense sample',
    'Mẫu Task': 'Task sample',
    'Nhập nhanh hoặc gõ / để xem lệnh... (Shift+Enter xuống dòng)': 'Type naturally or / for commands... (Shift+Enter for new line)',
    'Lặp lại': 'Repeat',
    'Số kỳ': 'Count',
    'Không lặp': 'One-time',
    'Tên việc': 'Task',
    'Ưu tiên': 'Priority',
    'Môn / Dự án': 'Subject / Project',
    'Địa điểm (tùy chọn)': 'Location (optional)',
    'Tùy chọn': 'Optional',
    '✓ Đã lưu': '✓ Saved',
    'Đã hủy. Bạn có thể nhập lại khi khác nhé!': 'Cancelled. Feel free to enter again anytime!',
    'Nhập tỷ lệ cho từng người': 'Enter ratio for each member',
    'Nhập số tiền (₫) cho từng người': 'Enter amount (₫) for each member',
    'Nhập tỷ lệ phần trăm hoặc số phần cho từng người (VD: 2, 1, 1).': 'Enter percentage or share parts for each member (e.g. 2, 1, 1).',
    'Nhập số tiền từng người phải chịu. Tổng phải bằng tổng khoản chi.': "Enter each member's share. The total must equal the expense amount.",
    'Tỷ lệ (VD: 2)': 'Ratio (e.g. 2)',
    'Số tiền (₫)': 'Amount (₫)',
    "Dán ảnh bằng": "Paste image with",
    ", kéo thả vào đây hoặc chọn từ máy": ", drag & drop here, or choose from device",
    "+ Chèn ảnh": "+ Insert image",
    "Chọn ảnh đính kèm": "Choose attached images",
    "Viết nội dung bạn muốn trao đổi... (có thể nhấn Ctrl+V để dán ảnh chụp màn hình)": "Write your message... (you can press Ctrl+V to paste a screenshot)",
    "Góp ý và hỗ trợ": "Feedback & Support",
    "Gửi lời nhắn": "Send a Message",
    "Gửi tin nhắn của bạn cho chúng tôi": "Send us your message",
    "Họ và tên": "Full Name",
    "Số điện thoại": "Phone Number",
    "Ví dụ: Tư vấn sản phẩm": "e.g. Product consultation",
    "Lời nhắn": "Message",
    "Gửi tin": "Send Message",
    "Tư vấn sản phẩm": "Product consultation",
    "Ví dụ: Góp ý cải thiện giao diện UniSpace": "e.g. Suggestion to improve UniSpace UI",
    "Vui lòng điền đầy đủ họ tên, email, tiêu đề và nội dung.": "Please fill in your full name, email, title, and message.",
    "Vui lòng điền đầy đủ họ tên, email, tiêu đề và nội dung trước khi gửi.": "Please fill in your full name, email, title, and message before sending.",
    "Nhập tên và chọn ảnh đại diện (nếu muốn). Dữ liệu được lưu trên thiết bị này.": "Enter your name and choose a profile photo (optional). Data is saved on this device.",
    "Ảnh đại diện (tùy chọn)": "Profile photo (optional)",
    "Chọn ảnh": "Choose photo",
    "PNG, JPG, WebP · Tối đa 10 MB": "PNG, JPG, WebP · Max 10 MB",
    "Chọn ảnh đại diện": "Choose profile photo",
    "Đổi ảnh đại diện": "Change profile photo",
    "Xóa ảnh đại diện": "Remove profile photo",
    "Đã cập nhật ảnh đại diện!": "Profile photo updated!",
    "Đã xóa ảnh đại diện, trở về chữ cái viết tắt.": "Profile photo removed, reverted to initials.",
    "Không thể lưu ảnh đại diện trong trình duyệt.": "Could not save profile photo in browser storage.",
    "Không thể tải ảnh đại diện.": "Could not load profile photo.",
    "Nhập lịch": "Import Schedule",
    "Xuất lịch": "Export Schedule",
    "Xuất file lịch trình": "Export Schedule File",
    "Xuất file chi tiêu": "Export Expense File",
    "Chọn định dạng phù hợp để đồng bộ với Google Calendar, OneNote, Outlook hoặc Excel.": "Choose a format to sync with Google Calendar, OneNote, Outlook, or Excel.",
    "Xuất toàn bộ dữ liệu thu chi ra Excel để lưu trữ, phân tích hoặc tải file mẫu để nhập nhanh.": "Export all income & expense records to Excel for archiving and analysis, or download a template for quick import.",
    "Google Calendar / Outlook / Apple": "Google Calendar / Outlook / Apple",
    "Chuẩn iCalendar (.ics) gồm sự kiện và công việc": "Standard iCalendar (.ics) with events and tasks",
    "Microsoft OneNote": "Microsoft OneNote",
    "Trang bảng lịch trình kèm checklist sẵn dán vào OneNote": "Schedule table & checklist page ready to paste into OneNote",
    "Excel nhiều sheet": "Multi-sheet Excel",
    "Gộp 2 sheet Lịch trình và Công việc (.xlsx)": "Combines Schedule and Tasks sheets (.xlsx)",
    "Google Calendar CSV": "Google Calendar CSV",
    "Bảng tính CSV UTF-8 nhập trực tiếp vào Google Calendar": "UTF-8 CSV spreadsheet ready to import into Google Calendar",
    "Excel đầy đủ (4 sheet)": "Full Excel (4 sheets)",
    "Gồm Giao dịch, Tổng quan, Ngân sách và Danh mục": "Includes Transactions, Overview, Budgets, and Categories",
    "Bảng tính CSV (UTF-8)": "CSV Spreadsheet (UTF-8)",
    "Nhẹ, mở trực tiếp bằng Excel và hoạt động ngoại tuyến": "Lightweight, opens directly in Excel and works offline",
    "Tải file Excel mẫu": "Download Excel Template",
    "File mẫu chuẩn cột để điền và nhập lại vào Smart Expense": "Standard template to fill in and import back into Smart Expense",
    "Hỗ trợ nhập nhiều file cùng lúc: .ics, .zip (Google Calendar), .mht/.html/.txt/.md (OneNote), .xlsx/.csv": "Supports multi-file import: .ics, .zip (Google Calendar), .mht/.html/.txt/.md (OneNote), .xlsx/.csv",
    "Khi nhập file: chấp nhận .xlsx, .xls, .csv — tự động lọc trùng và giữ nguyên ví / danh mục": "Import supports .xlsx, .xls, .csv — auto-deduplicates and preserves wallets & categories",
    "Hỗ trợ Google Calendar (.ics, .zip), OneNote (.html, .mht, .txt, .md), Excel (.xlsx, .xls) và CSV": "Supports Google Calendar (.ics, .zip), OneNote (.html, .mht, .txt, .md), Excel (.xlsx, .xls), and CSV",
    "Xuất ra Google Calendar (.ics), OneNote (.html), Excel (.xlsx) hoặc CSV": "Export to Google Calendar (.ics), OneNote (.html), Excel (.xlsx), or CSV",
    "Yay! Đã xuất file": "Yay! Exported file",
    "thành công.": "successfully.",
    "Định dạng tệp chưa được hỗ trợ:": "Unsupported file format:",
    "Không tìm thấy tệp lịch (.ics, .csv, .html) hợp lệ bên trong file ZIP.": "No valid schedule files (.ics, .csv, .html) found inside the ZIP archive.",
    "Số điện thoại chưa hợp lệ": "Invalid phone number",
    "Số điện thoại chưa hợp lệ.": "Invalid phone number.",
    "Vui lòng nhập số điện thoại hợp lệ (8–15 chữ số).": "Please enter a valid phone number (8–15 digits).",
    "Góp ý": "Feedback",
    "Cần hỗ trợ": "Support",
    "Báo lỗi": "Bug report",
    "Thao tác liên hệ nhanh": "Quick contact actions",
    "Ví tiền mặt": "Cash Wallet",
    "Ví MoMo": "MoMo Wallet",
    "Ví ZaloPay": "ZaloPay Wallet",
    "Ăn uống": "Food & Dining",
    "Học tập": "Study",
    "Mua sắm": "Shopping",
    "Di chuyển": "Transport",
    "Sinh hoạt phí": "Living Expenses",
    "Giải trí": "Entertainment",
    "Sức khỏe": "Health",
    "Hóa đơn": "Bills",
    "Khác": "Other",
    "Tiền gia đình": "Family Allowance",
    "Lương": "Salary",
    "Làm thêm": "Part-time Work",
    "Học bổng": "Scholarship",
    "Thưởng": "Bonus",
    "UniBot đã phân tích được:": "UniBot parsed:",
    "✓ Xác nhận lưu": "✓ Confirm & Save",
    "Bạn có thể chỉnh sửa các thông tin trên trước khi xác nhận.": "You can edit the fields above before confirming.",
    "🔁 = sự kiện lặp hằng tuần (tạo sẵn 12 tuần). Bạn có thể chỉnh ngày/giờ trước khi lưu.": "🔁 = weekly recurring event (12 weeks generated). You can adjust dates/times before saving.",
    "UniSpace — Trang chủ | Quản lý công việc & chi tiêu": "UniSpace — Dashboard | Your Work Life, Organized",
    "UniSpace — Liên hệ cá nhân": "UniSpace — Personal Contact",
    "Chế độ Sáng": "Light Mode",
    "Chế độ Tối": "Dark Mode",
    "Cà phê Latte Pastel": "Pastel Coffee Latte",
    "Monet — Cánh đồng hoa hướng dương": "Monet — Sunflower Field",
    "Nhập Excel": "Import Excel",
    "Xuất Excel": "Export Excel",
    "Biểu tượng (emoji)": "Icon (emoji)",
    "Lịch biểu": "Agenda",
    "Hạn chót": "Deadline",
    "Mở Lịch trình →": "Open Schedule →",
    "VD: Thiết kế Web": "e.g., Web Design",
    "Tháng trước": "Previous month",
    "Tháng sau": "Next month",
    "Chọn tháng": "Select month",
    "Chọn năm": "Select year",
    "Quản lý thu chi thông minh — tiêu tiền có kế hoạch, sống chill không lo.": "Smart money management — plan your spending and stay carefree.",
    "Sửa ghi chú": "Edit note",
    "Xóa ghi chú": "Delete note",
    "Sửa ngân sách": "Edit budget",
    "Xóa ngân sách": "Delete budget",
    "Xóa khoản chi": "Delete expense",
    "Sửa công việc": "Edit task",
    "Xóa công việc": "Delete task",
    "Danh sách giao dịch": "Transaction list",
    "Thông báo": "Notifications",
    "Khách": "Guest",
    "Thg 1": "Jan", "Thg 2": "Feb", "Thg 3": "Mar", "Thg 4": "Apr",
    "Thg 5": "May", "Thg 6": "Jun", "Thg 7": "Jul", "Thg 8": "Aug",
    "Thg 9": "Sep", "Thg 10": "Oct", "Thg 11": "Nov", "Thg 12": "Dec",
    "Gửi tin nhắn trực tiếp qua EmailJS đến 20126875tkl@gmail.com.": "Send a direct message via EmailJS to 20126875tkl@gmail.com.",
    // Confirm & Toast & EmailJS 2-step
    "Xóa giao dịch này?": "Delete this transaction?",
    "Xóa ngân sách này?": "Delete this budget?",
    "Xóa danh mục này?": "Delete this category?",
    "Xóa khoản chi này?": "Delete this expense?",
    "Xóa nhóm này và toàn bộ khoản chi?": "Delete this group and all its shared expenses?",
    "Xóa công việc này?": "Delete this task?",
    "Xóa sự kiện này?": "Delete this event?",
    "Xóa ghi chú này?": "Delete this note?",
    "Khôi phục toàn bộ dữ liệu demo ban đầu? Dữ liệu hiện tại sẽ bị thay thế.": "Restore all original demo data? Current data will be replaced.",
    "Xóa toàn bộ dữ liệu (giao dịch, ngân sách, lịch trình, công việc, nhóm chia tiền, ghi chú)?\nHành động này sẽ đưa web về trạng thái trống hoàn toàn.": "Clear all data (transactions, budgets, schedule, tasks, expense groups, notes)?\nThis will reset the app to an empty state.",
    "Thiếu thông tin bắt buộc": "Missing required fields",
    "Vui lòng điền đầy đủ họ tên, email, chủ đề và nội dung.": "Please fill in your full name, email, subject, and message.",
    "Vui lòng điền đầy đủ họ tên, email, chủ đề và nội dung trước khi gửi.": "Please fill in your full name, email, subject, and message before sending.",
    "Vui lòng điền đầy đủ thông tin trước khi gửi.": "Please fill in all required fields before sending.",
    "Email chưa đúng định dạng": "Invalid email address",
    "Vui lòng nhập đúng địa chỉ email để nhận phản hồi.": "Please enter a valid email address so we can reply.",
    "Vui lòng kiểm tra lại địa chỉ email để nhận phản hồi.": "Please check your email address so we can reply.",
    "Địa chỉ email chưa đúng định dạng.": "Invalid email address format.",
    "Đang gửi...": "Sending...",
    "Đang gửi email liên hệ (1/2)...": "Sending Contact Us email (1/2)...",
    "Đang gửi góp ý (1/2)...": "Sending feedback (1/2)...",
    "Đang gửi thông báo đến": "Sending notification to",
    "Đang gửi email xác nhận tự động (2/2)...": "Sending Auto Reply confirmation (2/2)...",
    "Đang gửi thư phản hồi tự động tới": "Sending automatic reply to",
    "Đã gửi email & thư xác nhận thành công!": "Email & auto-reply sent successfully!",
    "Đã gửi góp ý & email xác nhận thành công!": "Feedback & auto-reply sent successfully!",
    "Đã gửi email thành công!": "Email sent successfully!",
    "Đã gửi góp ý thành công!": "Feedback sent successfully!",
    "Cảm ơn": "Thank you",
    "Thông báo đã gửi tới": "Notification sent to",
    "và email tự động đã gửi đến": "and an auto-reply was sent to",
    "Không thể gửi email phản hồi tự động (Auto Reply)": "Could not send Auto Reply email",
    "EmailJS chưa gửi được email liên hệ": "EmailJS could not send the contact email",
    "Không thể gửi qua EmailJS": "Could not send via EmailJS",
    "Tin nhắn đã gửi đến quản trị viên, nhưng bước gửi thư xác nhận tới": "Message was sent to the admin, but sending the auto-reply to",
    "Góp ý đã gửi đến quản trị viên, nhưng bước gửi thư xác nhận tới": "Feedback was sent to the admin, but sending the auto-reply to",
    "gặp lỗi": "failed",
    "Phản hồi lỗi": "Error response",
    "Mã": "Code",
    "Gửi email thất bại": "Failed to send email",
    "Chưa gửi được": "Could not send",
    "Chưa gửi được. Vui lòng thử lại sau.": "Could not send. Please try again later.",
    "Lỗi kết nối EmailJS": "EmailJS connection error",
    "Vui lòng thử lại sau ít phút.": "Please try again in a few minutes.",
    "Chưa tải được cấu hình EmailJS.": "EmailJS configuration failed to load.",
    "Chưa cấu hình đầy đủ mã EmailJS.": "EmailJS credentials are incomplete.",
    "Lỗi khi gửi qua EmailJS SDK": "Error sending via EmailJS SDK",
    "Không thể kết nối tới máy chủ EmailJS": "Unable to reach the EmailJS server",
    "Mở ứng dụng email để gửi thủ công →": "Open email app to send manually →",
    "Đã sao chép địa chỉ email.": "Email address copied.",
    "Xem trước ảnh đính kèm": "Attached image preview",
    "Đóng xem trước ảnh": "Close image preview",
    "Ảnh đính kèm": "Attached image",
    "Xem lớn ảnh": "Preview image",
    "Xóa ảnh": "Remove image",
    "Không đọc được tệp ảnh": "Could not read image file",
    "Không thể giải mã hình ảnh": "Could not decode image",
    "Không thể xử lý ảnh": "Could not process image",
    "Chỉ có thể đính kèm tối đa 3 ảnh.": "You can attach up to 3 images.",
    "Vui lòng chỉ chọn tệp hình ảnh (PNG, JPG, WebP, GIF).": "Please select image files only (PNG, JPG, WebP, GIF).",
    "Ảnh vượt quá 10 MB, vui lòng chọn ảnh nhỏ hơn.": "Image exceeds 10 MB; please choose a smaller file.",
    "Ảnh đính kèm (vui lòng đính kèm thủ công)": "Attached images (please attach manually)",
    "Người gửi": "Sender",
    "Email phản hồi": "Reply-to email",
    // Built-in demo data labels (exact match only)
    "Họp giao ban": "Team stand-up",
    "Họp dự án": "Project meeting",
    "Gặp khách hàng": "Client meeting",
    "Trao đổi 1-1": "1-on-1 sync",
    "Hẹn đối tác": "Partner meeting",
    "Tổng kết tuần": "Weekly wrap-up",
    "Họp nhóm dự án": "Project team meeting",
    "Nộp báo cáo tháng": "Submit monthly report",
    "Khám sức khỏe định kỳ": "Routine health checkup",
    "Sinh nhật bạn thân": "Best friend's birthday",
    "Trả lời email tồn đọng": "Clear pending emails",
    "Hoàn thiện bản đề xuất": "Finalize proposal",
    "Gửi báo cáo tháng": "Send monthly report",
    "Chuẩn bị tài liệu họp": "Prepare meeting materials",
    "Chuẩn bị slide thuyết trình": "Prepare presentation slides",
    "Đăng ký nghỉ phép": "Submit leave request",
    "Hành chính": "Admin",
    "Đề xuất": "Proposal",
    "Khách hàng": "Client",
    "Nhân sự": "HR",
    "Kế hoạch tuần": "Weekly plan",
    "Quán cà phê": "Coffee shop",
    "Thư viện": "Library",
    "Nộp online": "Online submission",
    "Phòng khám": "Clinic",
    "Quán nướng": "BBQ restaurant",
    "Ý tưởng dự án": "Project ideas",
    "Thêm tính năng nhắc deadline qua toast. Làm phần thống kê chi tiêu theo tuần cho đẹp.": "Add deadline toast reminders. Polish the weekly expense statistics view.",
    "Công thức cần nhớ": "Quick shortcuts",
    "k = 1.000đ, tr = 1.000.000đ. UniBot hiểu: \"Ăn trưa 35k #ăn uống\".": "k = 1,000₫, tr = 1,000,000₫. UniBot understands: \"Lunch 35k #food\".",
    "Ăn trưa": "Lunch",
    "Ăn sáng": "Breakfast",
    "ăn sáng": "breakfast",
    "Thưởng làm thêm": "Overtime bonus",
    "làm thêm": "part-time",
    "Cà phê với bạn": "Coffee with friends",
    "bạn bè": "friends",
    "Mua văn phòng phẩm": "Office supplies",
    "công việc": "work",
    "Thu nhập ngoài": "Side income",
    "Đi chơi": "Hangout",
    "Xăng xe": "Fuel",
    "Mua sách kỹ năng": "Skill books",
    "Tiền điện nước": "Electricity & water bill",
    "sinh hoạt": "living",
    "Ăn tối cùng đồng nghiệp": "Dinner with colleagues",
    "Mua phụ kiện làm việc": "Work accessories",
    "Khám răng": "Dental checkup",
    "sức khỏe": "health",
    "Mua áo thun": "Buy T-shirt",
    "Phụ cấp công việc": "Work allowance",
    "phụ cấp": "allowance",
    "Lương tháng": "Monthly salary",
    "lương": "salary",
    "Nhóm dự án": "Project Team",
    "In ấn poster": "Poster printing",
    "Cơm văn phòng": "Office lunch",
    "Mua domain & hosting": "Domain & hosting",
    // ---- Sao lưu & Khôi phục (Backup & Restore) ----
    "Sao lưu & Khôi phục": "Backup & Restore",
    "Sao lưu & khôi phục": "Backup & Restore",
    "Sao lưu": "Backup",
    "Khôi phục": "Restore",
    "Bản chụp an toàn": "Safety snapshots",
    "Tạo bản sao lưu & tải xuống": "Create backup & download",
    "Xem nội dung JSON": "View JSON content",
    "Lịch sử sao lưu trên thiết bị này": "Backup history on this device",
    "Chỉ lưu thông tin mô tả của các lần sao lưu (thời điểm, dung lượng) — file sao lưu vẫn nằm trong thư mục Tải xuống của bạn.": "Only backup metadata (time, size) is stored here — the backup files themselves stay in your Downloads folder.",
    "Xóa lịch sử": "Clear history",
    "Chọn hoặc kéo thả file sao lưu (.json)": "Choose or drop a backup file (.json)",
    "Dữ liệu hiện tại sẽ KHÔNG bị thay đổi cho tới khi bạn xác nhận.": "Your current data will NOT change until you confirm.",
    "1. Chọn cách khôi phục": "1. Choose a restore mode",
    "Gộp dữ liệu": "Merge data",
    "Giữ nguyên dữ liệu hiện có, chỉ thêm bản ghi mới và xử lý bản ghi trùng theo lựa chọn bên dưới.": "Keep existing data, only add new records and handle duplicates with the option below.",
    "Khôi phục không gộp": "Restore without merging",
    "Nhập toàn bộ bản ghi trong file thành bản ghi mới (tự sinh ID mới), cho phép tồn tại bản ghi trùng.": "Import every record in the file as a new record (fresh IDs), duplicates allowed.",
    "Thay thế dữ liệu": "Replace data",
    "Xóa dữ liệu hiện tại của các mục đã chọn và thay bằng dữ liệu trong file. Luôn tạo bản chụp an toàn trước khi thay.": "Delete the current data of the selected datasets and replace it with the file data. A safety snapshot is always created first.",
    "2. Khi gặp bản ghi trùng, xử lý thế nào?": "2. How should duplicate records be handled?",
    "Bỏ qua bản ghi trùng (giữ dữ liệu hiện tại)": "Skip duplicates (keep current data)",
    "Giữ bản ghi hiện tại": "Keep the existing record",
    "Dùng bản ghi trong file (ghi đè)": "Use the record from the file (overwrite)",
    "Nhập thành bản ghi riêng (ID mới)": "Import as a separate record (new ID)",
    "3. Chọn dữ liệu cần khôi phục": "3. Choose datasets to restore",
    "Khôi phục cả cài đặt (theme, ngôn ngữ, cỡ chữ, tên hiển thị…)": "Also restore settings (theme, language, font size, display name…)",
    "Tôi hiểu rằng dữ liệu hiện tại của các mục đã chọn sẽ bị xóa và thay thế.": "I understand the current data of the selected datasets will be deleted and replaced.",
    "Hủy và chọn file khác": "Cancel and choose another file",
    "Khôi phục dữ liệu": "Restore data",
    "Sao lưu toàn bộ giao dịch, ngân sách, danh mục, lịch trình, công việc, ghi chú, nhóm chia tiền, ví và cài đặt vào một file JSON duy nhất.": "Back up every transaction, budget, category, schedule, task, note, shared group, wallet and setting into a single JSON file.",
    "Mỗi lần khôi phục, UniSpace tự động chụp lại toàn bộ dữ liệu hiện tại trước khi ghi. Nếu kết quả không như mong muốn, bạn có thể quay lại bản chụp này.": "Before every restore, UniSpace automatically snapshots all current data. If the result is not what you expected, you can roll back to that snapshot.",
    "Chưa có lần sao lưu nào trên thiết bị này.": "No backups on this device yet.",
    "Chưa có bản chụp an toàn nào. Bản chụp được tạo tự động ngay trước mỗi lần khôi phục.": "No safety snapshots yet. One is created automatically right before each restore.",
    "Xem trước dữ liệu trong file": "Backup preview",
    "Thời điểm": "Created",
    "Dung lượng": "Size",
    "Bản ghi": "Records",
    "bản ghi trong file": "records in file",
    "bản ghi hiện có": "existing records",
    "sẽ được ghi": "will be written",
    "bản ghi trùng khớp": "exact duplicates",
    "xung đột / ghi đè": "conflicts / overwritten",
    "sẽ bỏ qua": "will be skipped",
    "Trong file": "In file",
    "Hiện có": "Existing",
    "Ghi mới": "New",
    "Trùng": "Duplicate",
    "Ghi đè": "Overwrite",
    "Bỏ qua": "Skip",
    "Quay lại bản chụp này": "Restore this snapshot",
    "Xóa bản chụp": "Delete snapshot",
    "Dữ liệu": "Dataset",
    "Hợp lệ": "Valid",
    "Không hợp lệ": "Invalid",
    "Không thể khôi phục file này": "This file cannot be restored",
    "Khôi phục hoàn tất": "Restore complete",
    "Khôi phục thất bại": "Restore failed",
    "Đang khôi phục…": "Restoring…",
    "Dung lượng dữ liệu hiện tại": "Current data size",
    "Ví": "Wallets",
    "Giao dịch": "Transactions",
    "Giao dịch định kỳ": "Recurring rules",
    "Ngân sách": "Budgets",
    "Danh mục": "Categories",
    "Lịch trình": "Schedule",
    "Công việc": "Tasks",
    "Ghi chú": "Notes",
    "Nhóm chia tiền": "Shared groups"
  };
  // Tạo bảng ngược EN -> VI không bị ghi đè ngẫu nhiên bởi các cụm đồng nghĩa
  const enToVi = {};
  Object.entries(viToEn).forEach(([vi, en]) => {
    if (!Object.prototype.hasOwnProperty.call(enToVi, en)) {
      enToVi[en] = vi;
    }
  });
  Object.assign(enToVi, {
    // Ghim bản dịch ngược đã dùng từ trước (trước khi dọn key trùng) để hành vi không đổi
    'Transactions': 'Giao dịch',
    'Home': 'Trang chủ',
    'Smart Expense': 'Quản lý chi tiêu',
    'Smart Schedule': 'Lịch trình thông minh',
    'Contact': 'Liên hệ',
    'Financial Overview': 'Tổng quan tài chính',
    'Work Overview': 'Tổng quan công việc',
    'Study Overview': 'Tổng quan học tập',
    'Upcoming Events': 'Sự kiện sắp tới',
    'Productivity': 'Năng suất',
    'Note Manager': 'Quản lý ghi chú',
    'Smart Calculator': 'Máy tính thông minh',
    'Add Transaction': 'Thêm giao dịch',
    'Add Schedule': 'Thêm lịch',
    'Add Task': 'Thêm công việc',
    'Add Note': 'Thêm ghi chú',
    'Group Expense': 'Chi tiêu nhóm',
    'Open Calculator': 'Mở máy tính',
    'Theme Gallery': 'Bộ sưu tập giao diện',
    'Reset Demo Data': 'Đặt lại dữ liệu demo',
    'Details →': 'Chi tiết →',
    'Open Schedule →': 'Mở Schedule →',
    'View all →': 'Xem tất cả →',
    'Today': 'Hôm nay',
    'Quick split': 'Chia tiền nhanh',
    'Change name / sign in': 'Đổi tên / đăng nhập',
    'Demo sign-in': 'Đăng nhập demo',
    'Sign in': 'Đăng nhập',
    'Your name': 'Tên của bạn',
    'Password': 'Mật khẩu',
    'Enter a display name': 'Nhập tên hiển thị',
    'Enter a password': 'Nhập mật khẩu',
    'Continue': 'Tiếp tục',
    'Date': 'Ngày',
    'Note': 'Ghi chú',
    'Category': 'Danh mục',
    'Work': 'Công việc',
    'Study': 'Học tập',
    'Meeting': 'Cuộc họp',
    'Class': 'Lịch học',
    'Deliverable': 'Việc cần nộp',
    'Assignment': 'Bài tập',
    'Appointment': 'Lịch hẹn',
    'Exam': 'Thi cử',
    'Project': 'Dự án',
    'Subject': 'Môn học',
    'Current balance': 'Tổng số dư hiện tại',
    'Income this month': 'Thu tháng này',
    'Expenses this month': 'Chi tháng này',
    'Edit': 'Sửa',
    'Sun': 'Chủ nhật'
  });
  let lang = readStorage(KEY, 'vi') === 'en' ? 'en' : 'vi';
  let applying = false;
  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  const MONTH_EN_FULL = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAY_EN = { 2: 'Mon', 3: 'Tue', 4: 'Wed', 5: 'Thu', 6: 'Fri', 7: 'Sat' };
  function translateSegmentToEn(seg) {
    const t = seg.trim();
    if (!t) return seg;
    if (viToEn[t]) return viToEn[t];
    const emojiCat = t.match(/^([^\p{L}\p{N}]+)\s+(.+)$/u);
    if (emojiCat && viToEn[emojiCat[2].trim()]) {
      return emojiCat[1] + ' ' + viToEn[emojiCat[2].trim()];
    }
    if (/^1 sự kiện$/.test(t)) return '1 event';
    if (/^(\d+) sự kiện$/.test(t)) return t.replace(/^(\d+) sự kiện$/, '$1 events');
    if (/^Phòng họp (\d+)$/.test(t)) return t.replace(/^Phòng họp (\d+)$/, 'Meeting Room $1');
    if (/^Phòng (.+)$/.test(t)) return t.replace(/^Phòng (.+)$/, 'Room $1');
    return t
      .replace(/^(.+) thanh toán$/, 'Paid by $1')
      .replace(/^Chia đều$/, 'Equal split')
      .replace(/^Theo tỷ lệ$/, 'By ratio')
      .replace(/^Tùy chỉnh$/, 'Custom');
  }
  function translateValue(value, target) {
    const trimmed = value.trim();
    if (!trimmed) return value;
    const dict = target === 'en' ? viToEn : enToVi;
    let translated = dict[trimmed];
    if (!translated && target === 'en') {
      // Normalize whitespace for multi-line HTML text nodes (e.g., shortcut hint paragraph)
      const collapsed = trimmed.replace(/\s+/g, ' ');
      if (dict[collapsed]) translated = dict[collapsed];
    }
    if (!translated && target === 'en') {
      const dynamicTranslations = [
        [/^(\d+) sự kiện$/, '$1 events'],
        [/^(\d+) giao dịch$/, '$1 transactions'],
        [/^(\d+) buổi$/, '$1 sessions'],
        [/^\+(\d+) sự kiện nữa$/, '+$1 more events'],
        [/^Xóa cả chuỗi \((\d+)\)$/, 'Delete entire series ($1)'],
        [/^Đã dùng (.+)$/, 'Used $1'],
        [/^(.+) tháng này$/, '$1 this month'],
        [/^tháng (\d{1,2})[\/\s,]+(\d{4})$/i, (_, m, y) => (MONTH_EN_FULL[Number(m)] || ('Month ' + m)) + ' ' + y],
        [/^(\d{2}:\d{2}) (.+)$/, (_, tm, title) => viToEn[title.trim()] ? (tm + ' ' + viToEn[title.trim()]) : (tm + ' ' + title)],
        [/^Phòng họp (\d+)$/, 'Meeting Room $1'],
        [/^Phòng (.+)$/, 'Room $1'],
        [/^Chọn màu (.+)$/, 'Select color $1'],
        [/^Sửa danh mục (.+)$/, (_, c) => 'Edit category ' + (viToEn[c.trim()] || c.trim())],
        [/^Xóa danh mục (.+)$/, (_, c) => 'Delete category ' + (viToEn[c.trim()] || c.trim())],
        [/^Nhắc lịch \((\d+) phút nữa\): (.+) lúc (\d{2}:\d{2})$/, (_, mins, title, tm) => 'Reminder (in ' + mins + ' min): ' + (viToEn[title.trim()] || title.trim()) + ' at ' + tm],
        [/^Đã dán (\d+) ảnh vào góp ý!$/, 'Pasted $1 image(s) into feedback!'],
        [/^Đã đính kèm (\d+) ảnh!$/, 'Attached $1 image(s)!'],
        [/^Đã chọn (\d+)\/(\d+) ảnh$/, 'Selected $1/$2 image(s)'],
        [/^Tối đa (\d+) ảnh \(PNG, JPG, WebP\)$/, 'Up to $1 images (PNG, JPG, WebP)'],
        [/^Yay! Đã lưu giao dịch "(.+)" (.+)\. Dashboard đã được cập nhật!$/, 'Yay! Saved transaction "$1" ($2). Dashboard has been updated!'],
        [/^Yay! Đã lưu (\d+) sự kiện vào lịch\. Xem trong Smart Schedule nhé!$/, 'Yay! Saved $1 event(s) to your calendar. View them in Smart Schedule!'],
        [/^(Good (?:morning|afternoon|evening|night)), Khách!$/, '$1, Guest!'],
        [/^(Chào buổi (?:sáng|trưa|chiều|tối)), Khách!$/, (_, g) => (viToEn[g] || 'Hello') + ', Guest!'],
        [/^(\d+) hợp lệ$/, '$1 valid'],
        [/^(\d+) trùng lặp$/, '$1 duplicate'],
        [/^(\d+) lỗi$/, '$1 error(s)'],
        [/^(\d+) sự kiện hợp lệ$/, '$1 valid event(s)'],
        [/^(\d+) sự kiện \+ (\d+) công việc hợp lệ$/, '$1 event(s) + $2 task(s) valid'],
        [/^Dòng (\d+): (.+)$/, (_, row, msg) => 'Row ' + row + ': ' + (viToEn[msg.trim()] || msg.trim())],
        [/^Công việc dòng (\d+): (.+)$/, (_, row, msg) => 'Task row ' + row + ': ' + (viToEn[msg.trim()] || msg.trim())],
        [/^❌ (.+)$/, (_, msg) => '❌ ' + (viToEn[msg.trim()] || msg.trim())],
        [/^kèm (\d+) ảnh$/, 'with $1 image(s)'],
        [/^Xóa thành viên "(.+)" khỏi nhóm\?$/, 'Remove member "$1" from the group?'],
        [/^Xóa ví "(.+)"\?$/, 'Delete wallet "$1"?'],
        [/^Xóa toàn bộ (\d+) buổi trong chuỗi sự kiện lặp này\?$/, 'Delete all $1 sessions in this recurring series?'],
        [/^Được nhận (.+)$/, 'Owed $1'],
        [/^Phải trả (.+)$/, 'Owes $1'],
        [/^(\d+) thành viên • (\d+) khoản chi • Tổng (.+)$/, '$1 members • $2 expenses • Total $3'],
        [/^Đã hoàn thành (\d+)\/(\d+) công việc$/, '$1 of $2 tasks completed'],
        [/^Bạn đã hoàn thành (\d+) lịch trình hôm nay!$/, 'You completed $1 event(s) today!'],
        [/^Còn 1 ngày$/, '1 day left'],
        [/^Còn (\d+) ngày$/, '$1 days left'],
        [/^UniBot đã phân tích được (\d+) sự kiện:$/, 'UniBot parsed $1 event(s):'],
        [/^Thứ ([2-7]),\s*(.+)$/, (_, d, rest) => DAY_EN[d] + ', ' + rest],
        [/^Chủ [nN]hật,\s*(.+)$/, 'Sun, $1'],
        [/^Trước (\d+) phút$/, '$1 min before'],
        [/^Trước (\d+) giờ$/, '$1 hr before'],
        [/^Trước (\d+) ngày$/, '$1 day(s) before']
      ];
      if (trimmed === '1 sự kiện') {
        translated = '1 event';
      } else if (trimmed === '1 giao dịch') {
        translated = '1 transaction';
      } else {
        const rule = dynamicTranslations.find(([pattern]) => pattern.test(trimmed));
        if (rule) {
          translated = trimmed.replace(rule[0], rule[1]);
        } else {
          // Emoji-prefixed category option: "🍜 Ăn uống" -> "🍜 Food & Dining"
          const emojiMatch = trimmed.match(/^([^\p{L}\p{N}]+)\s+(.+)$/u);
          if (emojiMatch && viToEn[emojiMatch[2].trim()]) {
            translated = emojiMatch[1] + ' ' + viToEn[emojiMatch[2].trim()];
          } else if (trimmed.includes(' • ')) {
            const parts = trimmed.split(' • ').map(part => {
              let p = part.trim();
              if (p === 'Hôm nay') return 'Today';
              if (p === 'Ngày mai') return 'Tomorrow';
              if (/^Thứ [2-7]$/.test(p)) return DAY_EN[p.slice(-1)];
              if (/^Chủ [nN]hật$/.test(p)) return 'Sun';
              if (/^Thứ ([2-7]),\s*(.+)$/.test(p)) return p.replace(/^Thứ ([2-7]),\s*(.+)$/, (_, d, r) => DAY_EN[d] + ', ' + r);
              if (/^Chủ [nN]hật,\s*(.+)$/.test(p)) return p.replace(/^Chủ [nN]hật,\s*(.+)$/, 'Sun, $1');
              if (p.includes('Cả ngày')) p = p.replace(/Cả ngày/g, 'All day');
              return translateSegmentToEn(p);
            });
            const joined = parts.join(' • ');
            if (joined !== trimmed) translated = joined;
          } else {
            let next = trimmed;
            if (next.includes('Cả ngày')) next = next.replace(/Cả ngày/g, 'All day');
            if (next !== trimmed) translated = next;
          }
        }
      }
    } else if (!translated && target === 'vi') {
      const dynamicTranslations = [
        [/^(\d+) events$/, '$1 sự kiện'],
        [/^Used (.+)$/, 'Đã dùng $1'],
        [/^(\d+) of (\d+) tasks completed$/, 'Đã hoàn thành $1/$2 công việc'],
        [/^You completed (\d+) event\(s\) today!$/, 'Bạn đã hoàn thành $1 lịch trình hôm nay!'],
        [/^1 day left$/, 'Còn 1 ngày'],
        [/^(\d+) days left$/, 'Còn $1 ngày']
      ];
      const rule = dynamicTranslations.find(([pattern]) => pattern.test(trimmed));
      if (trimmed === '1 event') {
        translated = '1 sự kiện';
      } else if (rule) {
        translated = trimmed.replace(rule[0], rule[1]);
      } else {
        let next = trimmed;
        if (next.startsWith('Today • ')) next = next.replace('Today • ', 'Hôm nay • ');
        else if (next.startsWith('Tomorrow • ')) next = next.replace('Tomorrow • ', 'Ngày mai • ');
        else if (/^(Mon|Tue|Wed|Thu|Fri|Sat) • /.test(next)) next = next.replace(/^(Mon|Tue|Wed|Thu|Fri|Sat) • /, (_, day) => ({ Mon: 'Thứ 2', Tue: 'Thứ 3', Wed: 'Thứ 4', Thu: 'Thứ 5', Fri: 'Thứ 6', Sat: 'Thứ 7' })[day] + ' • ');
        else if (next.startsWith('Sun • ')) next = next.replace('Sun • ', 'Chủ nhật • ');
        if (next.includes('All day')) next = next.replace(/All day/g, 'Cả ngày');
        if (next !== trimmed) translated = next;
      }
    }
    if (!translated) return value;
    return value.replace(trimmed, translated);
  }
  function shouldSkipText(el) {
    if (!el) return true;
    if (/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/i.test(el.tagName)) return true;
    if (el.closest('[data-i18n-ignore]')) return true;
    return false;
  }
  function shouldSkipAttrs(el) {
    if (!el) return true;
    if (/^(SCRIPT|STYLE|CODE|PRE)$/i.test(el.tagName)) return true;
    if (el.hasAttribute && el.hasAttribute('data-lang-toggle')) return true;
    if (el.closest('[data-i18n-ignore]')) return true;
    if (el.closest(USER_CONTENT_SEL)) return true;
    return false;
  }
  function applyTextNode(textNode, targetLang) {
    const parent = textNode.parentElement;
    if (!origTextMap.has(textNode)) {
      origTextMap.set(textNode, textNode.nodeValue);
    }
    const base = origTextMap.get(textNode);
    const explicitEn = parent && parent.getAttribute && parent.getAttribute('data-en');
    if (targetLang === 'vi') {
      const restored = enToVi[base.trim()] ? base.replace(base.trim(), enToVi[base.trim()]) : base;
      if (textNode.nodeValue !== restored) textNode.nodeValue = restored;
    } else if (explicitEn && parent.childNodes.length === 1) {
      const nextVal = base.replace(base.trim(), explicitEn);
      if (textNode.nodeValue !== nextVal) textNode.nodeValue = nextVal;
    } else {
      const isUserNode = parent && parent.closest && parent.closest(USER_CONTENT_SEL);
      if (isUserNode) {
        const trimmed = base.trim();
        const exactEn = viToEn[trimmed] || (/^\d{2}:\d{2} /.test(trimmed) ? translateValue(trimmed, 'en') : null);
        if (exactEn && exactEn !== trimmed) {
          const nextVal = base.replace(trimmed, exactEn);
          if (textNode.nodeValue !== nextVal) textNode.nodeValue = nextVal;
        }
        return;
      }
      const nextVal = translateValue(base, 'en');
      if (textNode.nodeValue !== nextVal) textNode.nodeValue = nextVal;
    }
  }
  function applyElementAttrs(el, targetLang) {
    let saved = origAttrMap.get(el);
    if (!saved) {
      saved = {};
      origAttrMap.set(el, saved);
    }
    ['placeholder', 'title', 'aria-label'].forEach(attr => {
      if (!el.hasAttribute(attr)) return;
      if (!(attr in saved)) saved[attr] = el.getAttribute(attr);
      const base = saved[attr];
      if (targetLang === 'vi') {
        const restored = enToVi[base.trim()] ? base.replace(base.trim(), enToVi[base.trim()]) : base;
        if (el.getAttribute(attr) !== restored) el.setAttribute(attr, restored);
      } else {
        const nextVal = translateValue(base, 'en');
        if (el.getAttribute(attr) !== nextVal) el.setAttribute(attr, nextVal);
      }
    });
  }
  function translateNode(node) {
    if (!node || applying) return;
    applying = true;
    try {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
        acceptNode: function (textNode) {
          if (!textNode.nodeValue || !textNode.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          if (shouldSkipText(textNode.parentElement)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      const textNodes = [];
      while (walker.nextNode()) textNodes.push(walker.currentNode);
      textNodes.forEach(n => applyTextNode(n, lang));
      const elements = node.nodeType === 1 ? [node, ...node.querySelectorAll('*')] : [];
      elements.forEach(el => {
        if (shouldSkipAttrs(el)) return;
        applyElementAttrs(el, lang);
      });
    } finally {
      applying = false;
    }
  }
  function setLanguage(next, persist) {
    lang = next === 'en' ? 'en' : 'vi';
    document.documentElement.lang = lang;
    if (persist !== false) writeStorage(KEY, lang);
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      btn.textContent = lang === 'vi' ? 'EN' : 'VI';
      const label = lang === 'vi' ? 'EN — Chuyển sang tiếng Anh' : 'VI — Switch to Vietnamese';
      btn.title = label;
      btn.setAttribute('aria-label', label);
    });
    translateNode(document.documentElement);
    document.dispatchEvent(new CustomEvent('unispace:languagechange', { detail: { language: lang } }));
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => btn.addEventListener('click', () => setLanguage(lang === 'vi' ? 'en' : 'vi')));
    // Dịch nội dung được render động (Dashboard, Expense, Schedule, UniBot...)
    const observer = new MutationObserver(records => {
      if (applying) return;
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node.nodeType === Node.TEXT_NODE) {
            if (lang !== 'en') return;
            if (!node.nodeValue || !node.nodeValue.trim() || shouldSkipText(node.parentElement)) return;
            applying = true;
            try {
              applyTextNode(node, lang);
            } finally {
              applying = false;
            }
          } else if (node.nodeType === Node.ELEMENT_NODE) {
            if (lang === 'en' || node.hasAttribute('data-i18n') || node.querySelector('[data-i18n]')) {
              translateNode(node);
            }
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setLanguage(lang, false);
    // Sao chép số liên hệ dùng chung ở footer
    document.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-copy-phone]');
      if (!btn) return;
      const phone = '0378119474';
      const done = () => window.toast ? toast(lang === 'en' ? 'Phone number copied.' : 'Đã sao chép số điện thoại.') : null;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(phone).then(done).catch(() => copyFallback(phone, done));
      else copyFallback(phone, done);
    });
  });
  window.UniI18n = {
    getLanguage: () => lang,
    setLanguage: setLanguage,
    t: (text) => translateValue(String(text == null ? '' : text), lang),
    apply: () => translateNode(document.documentElement)
  };
  function copyFallback(text, done) {
    const input = document.createElement('textarea'); input.value = text;
    input.style.position = 'fixed'; input.style.opacity = '0'; document.body.appendChild(input); input.select();
    try { document.execCommand('copy'); done(); } catch (e) { if (window.toast) toast(text); }
    input.remove();
  }
})();
