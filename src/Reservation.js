import React, { useState, useEffect, useContext } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import './Reservation.css';
import AuthContext from './context/AuthContext';
import api from './api';
import SpaceReservationForm from './SpaceReservationForm';
import TrainedUserManage from './TrainedUserManage';
import ReservationOptionManage from './ReservationOptionManage';
import { KR_HOLIDAYS, nextOpenDay } from './lib/openDay';

// 달력은 갈래 셋만 색으로 가른다(메이커스페이스 = 붉은색, 공간 = 먹, 장비 = 옅은 먹).
// 무엇인지는 칸 안의 이름으로 읽는다. 휴관 · 수리중은 회색 빗금 면.
const MAKER_LABELS = ['3D프린터01', '3D프린터02', '레이저각인기'];
const SPACE_LABELS = ['이메리얼룸01', '이메리얼룸02', '창작방앗간', '공존', '휴관'];
const EQUIPMENT_LABELS = ['니콘 DSLR 카메라', '소니 캠코더', '360 카메라(교내연구소만 가능)',
  'LED 조명', '줌 사운드 레코더', '현장답사용 마이크리시버', '전자칠판', '노트북'];

// 칸이 좁을 때 쓰는 짧은 이름. 여기 없는 항목은 원래 이름을 그대로 쓴다.
const SHORT_NAMES = {
  '3D프린터01': '3D 01',
  '3D프린터02': '3D 02',
  '레이저각인기': '레이저',
  '이메리얼룸01': '룸 01',
  '이메리얼룸02': '룸 02',
  '창작방앗간': '방앗간',
  '니콘 DSLR 카메라': 'DSLR',
  '소니 캠코더': '캠코더',
  '360 카메라(교내연구소만 가능)': '360',
  'LED 조명': '조명',
  '줌 사운드 레코더': '레코더',
  '현장답사용 마이크리시버': '마이크',
  '전자칠판': '칠판',
};

// 같은 자리가 늘 같은 줄에 서도록 정한 차례
const LANE_ORDER = [...MAKER_LABELS, '이메리얼룸01', '이메리얼룸02', '창작방앗간', '공존', ...EQUIPMENT_LABELS];

// 첫 화면 빈 시간 판에서 넘어올 때 보던 날짜(/reservation?date=2026-12-28)
const dateFromLink = () => {
  const v = new URLSearchParams(window.location.search).get('date') || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;
};

const WEEKDAYS = '일월화수목금토';

// 예약 한 건의 갈래와 이름 차례를 정한다. 신청 자료(notes)의 갈래 값을 먼저 보고, 없으면 이름으로 가른다.
const describeReservation = (details, userInfo, isMaintenance) => {
  const has = (key) => Array.isArray(userInfo[key]) && userInfo[key].length > 0;
  const isClosed = details.includes('휴관') || (has('spaceTypes') && userInfo.spaceTypes.includes('closed'));
  const rank = (label) => {
    if (MAKER_LABELS.includes(label)) return 0;
    if (SPACE_LABELS.includes(label)) return 1;
    if (EQUIPMENT_LABELS.includes(label)) return 2;
    return 3;
  };
  const names = [...details].sort((a, b) => rank(a) - rank(b));

  let category = 'equipment';
  if (isClosed || isMaintenance) category = 'off';
  else if (has('makerSpaceTypes') || names.some((n) => MAKER_LABELS.includes(n))) category = 'maker';
  else if (has('spaceTypes') || names.some((n) => SPACE_LABELS.includes(n))) category = 'space';

  const lane = LANE_ORDER.indexOf(names[0]);
  return {
    category,
    names,
    isClosed,
    laneOrder: isClosed ? -1 : (lane === -1 ? LANE_ORDER.length : lane),
  };
};

const renderEventContent = (eventInfo) => {
  const { view, event } = eventInfo;
  const { category, names = [], startTime, endTime, phoneDisplay, isMaintenance, isClosed } = event.extendedProps;

  // 신청자 전화번호 뒷 네 자리: 본인 예약인지 확인하는 표시라 어떤 칸 크기에서도 숨기지 않는다.
  // 칸이 좁으면 (**** ) 를 떼고 숫자만 남긴다(Reservation.css).
  const phone = phoneDisplay && (
    <span className="rsv-ev-phone">
      <span className="rsv-ev-mask">(****</span>{phoneDisplay}<span className="rsv-ev-mask">)</span>
    </span>
  );

  // 월 보기: 갈래 표시 + 원래 제목 한 줄
  if (view.type === 'dayGridMonth') {
    return (
      <div className="rsv-month-ev" title={event.title}>
        <span className={`rsv-mark rsv-cat-${category}`} aria-hidden="true"></span>
        <span className="rsv-month-ev-text">{event.title}</span>
      </div>
    );
  }

  // 주 · 4일 · 하루 보기: 이름을 먼저, 시간과 연락처 뒷자리는 그 아래
  const state = isMaintenance ? '수리중' : '';
  const fullName = names.length > 0 ? names.join(', ') : (isClosed ? '휴관' : '');
  const first = names[0] || '';
  const shortName = (SHORT_NAMES[first] || first) + (names.length > 1 ? ` 외 ${names.length - 1}` : '');
  return (
    <div className="rsv-ev" title={event.title}>
      <span className="rsv-ev-name">
        {state && <span className="rsv-ev-state">{state}</span>}
        <span className="rsv-ev-full">{fullName}</span>
        <span className="rsv-ev-short">{shortName}</span>
      </span>
      <span className="rsv-ev-meta">
        <span className="rsv-ev-time">{startTime}-{endTime}</span>
        {phone}
      </span>
    </div>
  );
};

// 날짜 머리: 주 · 4일 · 하루 보기는 날짜 숫자와 요일, 월 보기는 요일만
const renderDayHeader = (arg) => {
  const dow = WEEKDAYS[arg.date.getDay()];
  if (arg.view.type === 'dayGridMonth') return dow;
  return (
    <>
      <span className="rsv-dayhead-num">{arg.date.getDate()}</span>
      <span className="rsv-dayhead-dow">{dow}</span>
    </>
  );
};

// 공휴일 칸 표시(쉬는 날). 날짜 값은 지역 시각 기준으로 만든다.
const dateKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const holidayClass = (arg) => (KR_HOLIDAYS.has(dateKey(arg.date)) ? ['rsv-holiday'] : []);

// 30분 단위 시간 옵션을 생성하는 헬퍼 함수 (관리자용: 9시~17시)
const generateTimeOptions = () => {
  const options = [];
  for (let h = 9; h <= 17; h++) {
    for (let m = 0; m < 60; m += 30) {
      if (h === 17 && m > 0) continue; // 17:00 까지만 포함
      const hour = h.toString().padStart(2, '0');
      const minute = m.toString().padStart(2, '0');
      options.push(`${hour}:${minute}`);
    }
  }
  return options;
};

// 새로운 예약을 생성하는 폼 컴포넌트 (관리자용)
const ReservationForm = ({ onAddEvent }) => {
  const [formData, setFormData] = useState({
    name: '',
    department: '',
    contact: '',
    reservationDate: '',
    startTime: '',
    endTime: '',
    spaceTypes: [],
    equipmentTypes: [],
    makerSpaceTypes: []
  });

  // 동적으로 로드되는 옵션
  const [spaceOptions, setSpaceOptions] = useState([]);
  const [equipmentOptions, setEquipmentOptions] = useState([]);
  const [makerSpaceOptions, setMakerSpaceOptions] = useState([]);

  // 기본 옵션
  const defaultSpaceOptions = [
    { value: 'emeral-room-01', label: '이메리얼룸01' },
    { value: 'emeral-room-02', label: '이메리얼룸02' },
    { value: 'creative-workshop', label: '창작방앗간' },
    { value: 'coexistence', label: '공존' },
    { value: 'closed', label: '휴관' }
  ];

  const defaultEquipmentOptions = [
    { value: 'nikon-dslr', label: '니콘 DSLR 카메라' },
    { value: 'sony-camcorder', label: '소니 캠코더' },
    { value: '360-camera', label: '360 카메라(교내연구소만 가능)' },
    { value: 'led-light', label: 'LED 조명' },
    { value: 'zoom-recorder', label: '줌 사운드 레코더' },
    { value: 'microphone', label: '현장답사용 마이크리시버' },
    { value: 'electronic-board', label: '전자칠판' },
    { value: 'laptop', label: '노트북' }
  ];

  // 2025년 1월 1일부터 3D프린터02 추가
  const currentDate = new Date();
  const january2025 = new Date(2025, 0, 1); // 2025년 1월 1일
  const isAfterJanuary2025 = currentDate >= january2025;
  
  const defaultMakerSpaceOptions = [
    { value: '3d-printer-01', label: '3D프린터01' },
    { value: 'laser-engraver', label: '레이저각인기' },
    ...(isAfterJanuary2025 ? [{ value: '3d-printer-02', label: '3D프린터02' }] : [])
  ];

  // 옵션 로드
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const [spaceRes, equipRes, makerRes] = await Promise.all([
          api.get('/api/reservation-options?category=space'),
          api.get('/api/reservation-options?category=equipment'),
          api.get('/api/reservation-options?category=makerspace')
        ]);

        const spaceData = spaceRes.data;
        const equipData = equipRes.data;
        const makerData = makerRes.data;

        const mergeOptions = (dbOptions, defaultOptions) => {
          const merged = [...defaultOptions];
          dbOptions.forEach(dbOpt => {
            if (!merged.find(opt => opt.value === dbOpt.value)) {
              merged.push(dbOpt);
            }
          });
          return merged;
        };

        // 모든 항목 이름순 정렬
        const spaceOptionsSorted = mergeOptions(spaceData, defaultSpaceOptions)
          .sort((a, b) => a.label.localeCompare(b.label, 'ko-KR'));
        
        const equipmentOptionsSorted = mergeOptions(equipData, defaultEquipmentOptions)
          .sort((a, b) => a.label.localeCompare(b.label, 'ko-KR'));
        
        const makerSpaceOptionsSorted = mergeOptions(makerData, defaultMakerSpaceOptions)
          .sort((a, b) => a.label.localeCompare(b.label, 'ko-KR'));
        
        setSpaceOptions(spaceOptionsSorted);
        setEquipmentOptions(equipmentOptionsSorted);
        setMakerSpaceOptions(makerSpaceOptionsSorted);
      } catch (error) {
        console.error('Error fetching options:', error);
        setSpaceOptions(defaultSpaceOptions);
        setEquipmentOptions(defaultEquipmentOptions);
        setMakerSpaceOptions(defaultMakerSpaceOptions);
      }
    };

    fetchOptions();
  }, []);

  const timeOptions = generateTimeOptions();

  const getSelectedLabel = (options, value) => {
    const option = options.find(opt => opt.value === value);
    return option ? option.label : value;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCheckboxChange = (name, value) => {
    setFormData(prev => {
      const currentArray = prev[name] || [];
      const newArray = currentArray.includes(value)
        ? currentArray.filter(item => item !== value)
        : [...currentArray, value];
      
      return {
        ...prev,
        [name]: newArray
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // 관리자는 제한 없이 등록 가능 (필수 필드만 체크)
    if (!formData.reservationDate || !formData.startTime || !formData.endTime) {
      alert('날짜와 시간을 모두 입력해주세요.');
      return;
    }

    if (formData.startTime >= formData.endTime) {
      alert('종료 시간은 시작 시간보다 늦어야 합니다.');
      return;
    }

    if (formData.spaceTypes.length === 0 && formData.equipmentTypes.length === 0 && formData.makerSpaceTypes.length === 0) {
      alert('공간, 장비 또는 메이커스페이스를 최소 하나는 선택해주세요.');
      return;
    }

    try {
      // 선택된 항목들의 라벨 가져오기
      const allSelectedTypes = [
        ...formData.spaceTypes.map(type => getSelectedLabel(spaceOptions, type)),
        ...formData.equipmentTypes.map(type => getSelectedLabel(equipmentOptions, type)),
        ...formData.makerSpaceTypes.map(type => getSelectedLabel(makerSpaceOptions, type))
      ].filter(Boolean);

      // 제목 생성
      const titlePrefix = formData.name ? `${formData.name} - ` : '관리자 등록 - ';
      const title = titlePrefix + allSelectedTypes.join(', ');

      const reservationData = {
        title,
        start: new Date(`${formData.reservationDate}T${formData.startTime}:00`).toISOString(),
        end: new Date(`${formData.reservationDate}T${formData.endTime}:00`).toISOString(),
        type: 'space',
        spaces: allSelectedTypes,
        equipment: [],
        notes: JSON.stringify({
          name: formData.name || '관리자',
          department: formData.department || '',
          contact: formData.contact || '',
          spaceTypes: formData.spaceTypes,
          equipmentTypes: formData.equipmentTypes,
          makerSpaceTypes: formData.makerSpaceTypes,
          isAdminCreated: true
        })
      };

      const response = await api.post('/api/schedules', reservationData);
      
      onAddEvent();

      // 폼 초기화
      setFormData({
        name: '',
        department: '',
        contact: '',
        reservationDate: '',
        startTime: '',
        endTime: '',
        spaceTypes: [],
        equipmentTypes: [],
        makerSpaceTypes: []
      });
      
      alert('예약이 성공적으로 등록되었습니다.');
    } catch (error) {
      console.error('Error creating reservation:', error);
      const errorMessage = error.response?.data?.error || '예약 생성에 실패했습니다.';
      alert(errorMessage);
    }
  };

  return (
    <div className="reservation-form-container">
      <h2>새 예약 등록 (관리자)</h2>
      <form onSubmit={handleSubmit} className="reservation-form">
        {/* 선택 정보 */}
        <div className="form-section">
          <label className="section-label">이름 (선택)</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleInputChange}
            className="form-input"
            placeholder="예약자 이름 또는 '수리중' 입력 (선택사항)"
          />
          <small className="rsv-admin-hint">
            수리중 예약을 등록하려면 이름에 '수리중'을 입력하고 해당 장비를 선택하세요.
          </small>
        </div>

        <div className="form-section">
          <label className="section-label">학과 및 소속 (선택)</label>
          <input
            type="text"
            name="department"
            value={formData.department}
            onChange={handleInputChange}
            className="form-input"
            placeholder="학과 및 소속 (선택사항)"
          />
        </div>

        <div className="form-section">
          <label className="section-label">연락처 (선택)</label>
          <input
            type="text"
            name="contact"
            value={formData.contact}
            onChange={handleInputChange}
            className="form-input"
            placeholder="연락처 (선택사항)"
          />
        </div>

        {/* 날짜 및 시간 */}
        <div className="form-section">
          <label className="section-label">예약날짜 *</label>
          <input
            type="date"
            name="reservationDate"
            value={formData.reservationDate}
            onChange={handleInputChange}
            className="form-input"
            required
          />
        </div>

        <div className="form-row">
          <div className="form-section" style={{flex: 1}}>
            <label className="section-label">시작시간 *</label>
            <select
              name="startTime"
              value={formData.startTime}
              onChange={handleInputChange}
              className="form-input"
              required
            >
              <option value="">선택하세요</option>
              {timeOptions.map(time => (
                <option key={`start-${time}`} value={time}>{time}</option>
              ))}
            </select>
          </div>

          <div className="form-section" style={{flex: 1}}>
            <label className="section-label">종료시간 *</label>
            <select
              name="endTime"
              value={formData.endTime}
              onChange={handleInputChange}
              className="form-input"
              required
            >
              <option value="">선택하세요</option>
              {timeOptions.map(time => (
                <option key={`end-${time}`} value={time}>{time}</option>
              ))}
            </select>
          </div>
        </div>

        {/* 공간 대여 */}
        <div className="form-section">
          <label className="section-label">공간대여</label>
          <div className="checkbox-group">
            {spaceOptions.map(option => (
              <div key={option.value} className="checkbox-item">
                <input
                  type="checkbox"
                  id={`admin-space-${option.value}`}
                  checked={formData.spaceTypes.includes(option.value)}
                  onChange={() => handleCheckboxChange('spaceTypes', option.value)}
                />
                <label htmlFor={`admin-space-${option.value}`}>{option.label}</label>
              </div>
            ))}
          </div>
        </div>

        {/* 장비 대여 */}
        <div className="form-section">
          <label className="section-label">장비대여</label>
          <div className="checkbox-group">
            {equipmentOptions.map(option => (
              <div key={option.value} className="checkbox-item">
                <input
                  type="checkbox"
                  id={`admin-equipment-${option.value}`}
                  checked={formData.equipmentTypes.includes(option.value)}
                  onChange={() => handleCheckboxChange('equipmentTypes', option.value)}
                />
                <label htmlFor={`admin-equipment-${option.value}`}>{option.label}</label>
              </div>
            ))}
          </div>
        </div>

        {/* 메이커스페이스 */}
        <div className="form-section">
          <label className="section-label">메이커스페이스</label>
          <div className="checkbox-group">
            {makerSpaceOptions.map(option => (
              <div key={option.value} className="checkbox-item">
                <input
                  type="checkbox"
                  id={`admin-maker-${option.value}`}
                  checked={formData.makerSpaceTypes.includes(option.value)}
                  onChange={() => handleCheckboxChange('makerSpaceTypes', option.value)}
                />
                <label htmlFor={`admin-maker-${option.value}`}>{option.label}</label>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" className="btn submit-btn">등록하기</button>
      </form>
    </div>
  );
};

function Reservation() {
  const [events, setEvents] = useState([]);
  const { token, user } = useContext(AuthContext);
  // 관리자 화면 요소(등록 양식 · 최근 예약 · 신청자 정보 · 삭제)는 관리자 역할일 때만 보인다(2026-12-21)
  const isAdmin = !!token && !!user && user.role === 'admin';
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showReservationForm, setShowReservationForm] = useState(false);
  const [showTrainedUserManage, setShowTrainedUserManage] = useState(false);
  const [showOptionManage, setShowOptionManage] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [recentReservations, setRecentReservations] = useState([]);

  // 화면 너비에 따라 초기 뷰를 결정하는 함수
  // 휴대폰은 하루 보기로 연다(나흘 · 주 보기는 겹친 예약의 이름이 들어갈 폭이 안 나온다)
  const isNarrow = window.innerWidth <= 768;
  const getInitialView = () => {
    return isNarrow ? 'timeGridDay' : 'timeGridWeek';
  };

  const formatEvent = (reservation) => {
    // notes에서 사용자 정보 파싱
    let userInfo = {};
    try {
      userInfo = JSON.parse(reservation.notes || '{}');
    } catch (e) {
      userInfo = {};
    }

    // 예약 날짜가 지났는지 확인
    const reservationDate = new Date(reservation.start);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPastDate = reservationDate < today;

    // 핸드폰번호 마지막 4자리 추출
    let phoneDisplay = '';
    // 관리자와 방금 신청한 사람은 전체 번호를, 그 밖에는 서버가 준 끝 네 자리(contactLast4)만 받는다
    const contact = String(userInfo.contact || userInfo.contactLast4 || '');
    if (contact) {
      const phone = contact.replace(/\D/g, ''); // 숫자만 추출
      phoneDisplay = phone.length >= 4 ? phone.slice(-4) : phone;
    }

    // 시간 포맷 (HH:MM)
    const startDate = new Date(reservation.start);
    const endDate = new Date(reservation.end);
    const startTime = `${startDate.getHours().toString().padStart(2, '0')}:${startDate.getMinutes().toString().padStart(2, '0')}`;
    const endTime = `${endDate.getHours().toString().padStart(2, '0')}:${endDate.getMinutes().toString().padStart(2, '0')}`;

    // 예약 내역 (공간, 장비, 메이커스페이스)
    let reservationDetails = [];
    if (reservation.spaces && reservation.spaces.length > 0) {
      reservationDetails = reservationDetails.concat(reservation.spaces);
    }
    if (reservation.equipment && reservation.equipment.length > 0) {
      reservationDetails = reservationDetails.concat(reservation.equipment);
    }
    const detailsText = reservationDetails.join(', ');

    // 제목 생성: 시간 + 내역 + 연락처
    // 수리중 예약인지 확인
    const isMaintenance = reservation.title && reservation.title.includes('수리중');
    
    let title = '';
    if (isMaintenance) {
      // 수리중 예약은 명확하게 표시
      title = `수리중 - ${startTime}-${endTime} ${detailsText}`;
    } else if (isPastDate && userInfo.name) {
      // 지난 날짜는 이름 마스킹
      const maskedName = userInfo.name.length > 2 
        ? userInfo.name.charAt(0) + '*'.repeat(userInfo.name.length - 2) + userInfo.name.charAt(userInfo.name.length - 1)
        : '*'.repeat(userInfo.name.length);
      title = `${startTime}-${endTime} ${detailsText}`;
      if (phoneDisplay) {
        title += ` (****${phoneDisplay})`;
      }
    } else {
      title = `${startTime}-${endTime} ${detailsText}`;
      if (phoneDisplay) {
        title += ` (****${phoneDisplay})`;
      }
    }

    // 갈래(색)와 이름 차례. 색은 CSS가 갈래 이름으로 칠한다.
    const { category, names, isClosed, laneOrder } = describeReservation(reservationDetails, userInfo, !!isMaintenance);

    return {
      id: reservation._id,
      title: title,
      start: new Date(reservation.start),
      end: new Date(reservation.end),
      allDay: false,
      classNames: [`rsv-cat-${category}`],
      extendedProps: {
        category,
        names,
        isClosed,
        isMaintenance: !!isMaintenance,
        laneOrder,
        startTime,
        endTime,
        type: reservation.type,
        spaces: reservation.spaces,
        equipment: reservation.equipment,
        notes: reservation.notes,
        status: reservation.status,
        userInfo: userInfo,
        // 수리중 일정에는 등록한 사람의 연락처를 보이지 않는다
        phoneDisplay: isMaintenance ? '' : phoneDisplay,
        isPastDate: isPastDate
      }
    };
  };

  useEffect(() => {
    const fetchReservations = async () => {
      try {
        setIsLoading(true);
        // 성능 최적화: 과거 3개월 ~ 미래 3개월 데이터만 조회
        const threeMonthsAgo = new Date();
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
        const threeMonthsLater = new Date();
        threeMonthsLater.setMonth(threeMonthsLater.getMonth() + 3);

        const response = await api.get('/api/schedules', {
          params: {
            start: threeMonthsAgo.toISOString(),
            end: threeMonthsLater.toISOString()
          }
        });
        const formattedEvents = response.data.map(formatEvent);
        setEvents(formattedEvents);

        // 최근 예약 10건 저장 (생성일 기준 내림차순)
        const sortedByCreated = [...response.data].sort((a, b) => {
          const dateA = new Date(a.createdAt || a.start);
          const dateB = new Date(b.createdAt || b.start);
          return dateB - dateA;
        });
        setRecentReservations(sortedByCreated.slice(0, 10));
      } catch (error) {
        console.error("Error fetching reservations:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchReservations();
  }, []);
  
  const handleAddEvent = async () => {
    // 새로운 예약이 추가되었을 때 데이터를 다시 가져옴
    try {
      // 최근 3개월 데이터만 조회 (비용 절감)
      const threeMonthsAgo = new Date();
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
      const futureDate = new Date();
      futureDate.setMonth(futureDate.getMonth() + 3); // 미래 3개월까지
      
      const response = await api.get('/api/schedules', {
        params: {
          start: threeMonthsAgo.toISOString(),
          end: futureDate.toISOString()
        }
      });
      const formattedEvents = response.data.map(formatEvent);
      setEvents(formattedEvents);
      
      // 최근 예약 10건도 업데이트
      const sortedByCreated = [...response.data].sort((a, b) => {
        const dateA = new Date(a.createdAt || a.start);
        const dateB = new Date(b.createdAt || b.start);
        return dateB - dateA;
      });
      setRecentReservations(sortedByCreated.slice(0, 10));
    } catch (error) {
      console.error("Error fetching reservations:", error);
    }
  };

  const handleEventClick = async (clickInfo) => {
    // 모든 사용자에게 상세 정보 모달을 띄움
    setSelectedEvent(clickInfo.event);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedEvent(null);
  };

  const handleDeleteReservation = async () => {
    if (!window.confirm('이 예약을 삭제하시겠습니까?')) {
      return;
    }

    try {
      await api.delete(`/api/schedules/${selectedEvent.id}`);
      alert('예약이 삭제되었습니다.');
      
      // 예약 목록 새로고침
      handleAddEvent();
      closeModal();
    } catch (error) {
      console.error('Delete error:', error);
      alert('삭제에 실패했습니다.');
    }
  };

  const handleReservationClick = () => {
    setShowReservationForm(true);
  };

  const closeReservationForm = () => {
    setShowReservationForm(false);
  };

  const handleTrainedUserManageClick = () => {
    setShowTrainedUserManage(true);
  };

  const closeTrainedUserManage = () => {
    setShowTrainedUserManage(false);
  };

  const handleOptionManageClick = () => {
    setShowOptionManage(true);
  };

  const closeOptionManage = () => {
    setShowOptionManage(false);
  };

  return (
    <div className="page-container reservation-container">
      <div className="page-header rsv-header">
        <h1>공간예약신청 일정</h1>
        <div className="rsv-actions">
          <button onClick={handleReservationClick} className="btn rsv-apply">공간 · 장비 신청하기</button>
          {isAdmin && (
            <>
              <button onClick={handleTrainedUserManageClick} className="btn btn-secondary">교육이수자 명단</button>
              <button onClick={handleOptionManageClick} className="btn btn-secondary">항목 관리</button>
            </>
          )}
        </div>
      </div>

      {/* 갈래 안내 한 줄. 불러오는 동안에는 같은 줄 끝에 알림이 선다. */}
      <div className="rsv-keyline">
        <ul className="rsv-legend" aria-label="달력 색 안내">
          <li><span className="rsv-mark rsv-cat-maker" aria-hidden="true"></span>메이커스페이스</li>
          <li><span className="rsv-mark rsv-cat-space" aria-hidden="true"></span>공간</li>
          <li><span className="rsv-mark rsv-cat-equipment" aria-hidden="true"></span>장비</li>
          <li><span className="rsv-mark rsv-cat-off" aria-hidden="true"></span>휴관 · 수리중</li>
        </ul>
        <p className="rsv-phonehint">숫자 네 자리는 신청하신 분의 전화번호 뒷자리입니다. <span>본인 예약인지 확인해 주세요.</span></p>
        {isLoading && (
          <p className="rsv-loading" role="status">예약 내역을 불러오는 중입니다...</p>
        )}
      </div>

      <div className={`rsv-calendar${isNarrow ? ' is-narrow' : ''}`}>
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView={getInitialView()}
        // 쉬는 날에 들어오면 다음 운영일을 먼저 보여 준다(첫 화면의 빈 시간 판과 같은 기준)
        initialDate={dateFromLink() || nextOpenDay()}
        views={{
          timeGridWeek: {
            buttonText: '주',
          },
          dayGridMonth: {
            buttonText: '월',
          },
          timeGridFourDay: {
            type: 'timeGrid',
            duration: { days: 4 },
            buttonText: '4일',
          },
          timeGridDay: {
            buttonText: '하루',
            titleFormat: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' },
          },
        }}
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: isNarrow ? 'timeGridDay,timeGridFourDay,dayGridMonth' : 'timeGridWeek,timeGridDay,dayGridMonth',
        }}
        events={events}
        locale="ko" // 한글 설정
        buttonText={{
          today: '오늘',
          month: '월',
          week: '주',
          day: '하루',
        }}
        titleRangeSeparator=" ~ "
        allDaySlot={false}
        slotMinTime="09:00:00"
        slotMaxTime="18:00:00"
        height="auto"
        displayEventTime={false}
        // 겹친 예약은 서로 덮지 않고 나란히 선다. 같은 자리는 같은 줄에 오게 차례를 정한다.
        slotEventOverlap={false}
        eventShortHeight={45}
        eventOrder="laneOrder,start,-duration,title"
        eventOrderStrict={true}
        // 날짜를 누르면 그날의 하루 보기로 간다
        navLinks={true}
        nowIndicator={true}
        fixedWeekCount={false}
        businessHours={{ daysOfWeek: [1, 2, 3, 4, 5], startTime: '10:00', endTime: '17:00' }}
        slotLabelContent={(arg) => arg.date.getHours()}
        dayHeaderContent={renderDayHeader}
        dayHeaderClassNames={holidayClass}
        dayCellClassNames={holidayClass}
        eventContent={renderEventContent}
        eventClick={handleEventClick}
        // 월 보기에서 날짜 칸을 누르면 그날의 하루 보기로 간다
        dateClick={(info) => {
          if (info.view.type === 'dayGridMonth') info.view.calendar.changeView('timeGridDay', info.date);
        }}
      />
      </div>

      {isAdmin && recentReservations.length > 0 && (
        <div className="recent-reservations-container">
          <h2>최근 예약 10건</h2>
          <div className="recent-reservations-list">
            {recentReservations.map((reservation, index) => {
              let userInfo = {};
              try {
                userInfo = JSON.parse(reservation.notes || '{}');
              } catch (e) {
                userInfo = {};
              }
              
              const startDate = new Date(reservation.start);
              const endDate = new Date(reservation.end);
              const createdAt = reservation.createdAt ? new Date(reservation.createdAt) : null;
              
              // 기본 옵션 정의 (label로 카테고리 판단용)
              const spaceLabels = ['이메리얼룸01', '이메리얼룸02', '창작방앗간', '공존', '휴관'];
              const equipmentLabels = ['니콘 DSLR 카메라', '소니 캠코더', '360 카메라(교내연구소만 가능)', 'LED 조명', '줌 사운드 레코더', '현장답사용 마이크리시버', '전자칠판', '노트북'];
              const makerSpaceLabels = ['3D프린터01', '3D프린터02', '레이저각인기'];
              
              // reservation.spaces를 카테고리별로 분류
              const spaces = reservation.spaces ? reservation.spaces.filter(item => spaceLabels.includes(item)) : [];
              const equipment = reservation.spaces ? reservation.spaces.filter(item => equipmentLabels.includes(item)) : [];
              const makerSpaces = reservation.spaces ? reservation.spaces.filter(item => makerSpaceLabels.includes(item)) : [];
              
              return (
                <div key={reservation._id} className="recent-reservation-item">
                  <div className="recent-item-number">{index + 1}</div>
                  <div className="recent-item-content">
                    <div className="recent-item-header">
                      <span className="recent-item-date">
                        {startDate.toLocaleDateString('ko-KR')} {startDate.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} - {endDate.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {createdAt && (
                        <span className="recent-item-created">
                          신청: {createdAt.toLocaleDateString('ko-KR')} {createdAt.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <div className="recent-item-info">
                      <strong>{userInfo.name || '이름 없음'}</strong> | {userInfo.department || '소속 없음'}
                    </div>
                    <div className="recent-item-details">
                      {spaces.length > 0 && (
                        <span className="recent-item-tag">공간: {spaces.join(', ')}</span>
                      )}
                      {equipment.length > 0 && (
                        <span className="recent-item-tag">장비: {equipment.join(', ')}</span>
                      )}
                      {makerSpaces.length > 0 && (
                        <span className="recent-item-tag">메이커스페이스: {makerSpaces.join(', ')}</span>
                      )}
                    </div>
                    {userInfo.contact && (
                      <div className="recent-item-contact">연락처: {userInfo.contact}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      
      {isAdmin && <ReservationForm onAddEvent={handleAddEvent} />}

      {isModalOpen && selectedEvent && (
        <div className="rsv-modal-backdrop" onClick={closeModal}>
          <div className="rsv-modal" role="dialog" aria-modal="true" aria-labelledby="rsv-modal-title" onClick={(e) => e.stopPropagation()}>
            <h3 id="rsv-modal-title">예약 상세 정보</h3>
            <dl className="rsv-modal-rows">
              <div><dt>날짜</dt><dd>{selectedEvent.start.toLocaleDateString('ko-KR')}</dd></div>
              <div><dt>시간대</dt><dd>{selectedEvent.start.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} - {selectedEvent.end.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</dd></div>
              <div><dt>예약내용</dt><dd>{selectedEvent.title}</dd></div>
              {isAdmin && selectedEvent.extendedProps.userInfo.name && (
                <div><dt>신청자</dt><dd>{selectedEvent.extendedProps.userInfo.name}</dd></div>
              )}
              {isAdmin && selectedEvent.extendedProps.userInfo.department && (
                <div><dt>학과</dt><dd>{selectedEvent.extendedProps.userInfo.department}</dd></div>
              )}
              {isAdmin && selectedEvent.extendedProps.userInfo.contact && (
                <div><dt>연락처</dt><dd>{selectedEvent.extendedProps.userInfo.contact}</dd></div>
              )}
            </dl>
            <div className="rsv-modal-buttons">
              {isAdmin && (
                <button onClick={handleDeleteReservation} className="btn btn-secondary rsv-modal-delete">삭제</button>
              )}
              <button onClick={closeModal} className="btn rsv-modal-close">닫기</button>
            </div>
          </div>
        </div>
      )}

      {showReservationForm && (
        <SpaceReservationForm 
          onClose={closeReservationForm} 
          onReservationAdded={handleAddEvent}
        />
      )}

      {showTrainedUserManage && (
        <TrainedUserManage onClose={closeTrainedUserManage} />
      )}

      {showOptionManage && (
        <ReservationOptionManage onClose={closeOptionManage} />
      )}

    </div>
  );
}

export default Reservation; 