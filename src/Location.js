import React, { useEffect, useRef, useState } from 'react';
import './pages/pages.css';
import './Location.css';

// 카카오 지도 API 키 (JavaScript 키)
const KAKAO_APP_KEY = '072a98b82dd39ad4ac6cc381d32b0fac';
// 한국전통문화대학교 온지관 좌표
const center = { lat: 36.3082, lng: 126.8994 };
// 지도가 못 뜬 때에도 길을 찾을 수 있게 카카오맵으로 가는 고리
const KAKAO_LINK = `https://map.kakao.com/link/map/디지털도화서,${center.lat},${center.lng}`;

function Location() {
  const mapRef = useRef(null);
  // 지도 모습: loading(불러오는 중) | ready(떴음) | failed(못 뜸. 등록되지 않은 주소에서는 열리지 않는다)
  const [mapState, setMapState] = useState('loading');

  useEffect(() => {
    // 8초가 지나도 안 뜨면 못 뜬 것으로 본다
    const giveUp = setTimeout(() => setMapState((st) => (st === 'ready' ? st : 'failed')), 8000);
    // 이미 카카오 맵 스크립트가 로드되어 있는지 확인
    if (window.kakao && window.kakao.maps) {
      initializeMap();
      return () => clearTimeout(giveUp);
    }

    const script = document.createElement('script');
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KAKAO_APP_KEY}&autoload=false`;
    script.async = true;
    script.onload = () => {
      window.kakao.maps.load(() => {
        initializeMap();
      });
    };
    script.onerror = () => {
      console.error('카카오 지도 API 스크립트 로드에 실패했습니다.');
      setMapState('failed');
    };
    document.head.appendChild(script);

    return () => {
      clearTimeout(giveUp);
      if (document.head.contains(script)) {
        document.head.removeChild(script);
      }
    };
  }, []);

  const initializeMap = () => {
    if (!mapRef.current) return;

    try {
      const mapOption = {
        center: new window.kakao.maps.LatLng(center.lat, center.lng),
        level: 3, // 확대 레벨 (숫자가 작을수록 확대)
      };

      const map = new window.kakao.maps.Map(mapRef.current, mapOption);

      // 마커 추가
      const markerPosition = new window.kakao.maps.LatLng(center.lat, center.lng);
      const marker = new window.kakao.maps.Marker({
        position: markerPosition,
      });
      marker.setMap(map);

      // 인포윈도우 추가
      const infowindow = new window.kakao.maps.InfoWindow({
        content: '<div style="padding:5px;font-size:12px;">디지털도화서</div>',
      });
      infowindow.open(map, marker);
      setMapState('ready');

    } catch (error) {
      console.error('지도 초기화 중 오류 발생:', error);
      setMapState('failed');
    }
  };

  return (
    <div className="page-container pages-root">
      <div className="page-header">
        <h1>오시는 길</h1>
      </div>
      <div className="location-content">
        <div className="location-info">
          <dl className="location-facts dh-num">
            <div>
              <dt>주소</dt>
              <dd>충청남도 부여군 규암면 백제문로 367-2</dd>
            </div>
            <div>
              <dt>장소</dt>
              <dd>한국전통문화대학교 온지관 207호 디지털도화서</dd>
            </div>
            <div>
              <dt>전화</dt>
              <dd><a href="tel:041-830-7189">041-830-7189</a></dd>
            </div>
            <div>
              <dt>운영시간</dt>
              <dd>평일 10:00-17:00<br />주말 및 공휴일 휴무</dd>
            </div>
          </dl>
          <a className="btn" href={KAKAO_LINK} target="_blank" rel="noopener noreferrer">카카오맵에서 보기</a>
        </div>
        <div className={`location-mapbox is-${mapState}`}>
          <div className="location-map" ref={mapRef} />
          {mapState !== 'ready' && (
            <div className="location-nomap">
              {mapState === 'loading' ? (
                <p>지도를 불러오고 있습니다.</p>
              ) : (
                <p>지도를 불러오지 못했습니다. 「카카오맵에서 보기」를 눌러 주세요.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Location; 