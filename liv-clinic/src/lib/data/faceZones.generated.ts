// 이 파일은 scripts/compile-concern-rules.mjs 가 생성합니다. 직접 수정하지 마세요.
// 원본: data/face-zones.csv · data/face-zone-translations.csv · data/concern-rules.csv
import type { Locale } from '@/i18n/routing';
import type { FaceZoneTreatments } from '@/lib/faceMap/zones';

export const FACE_ZONE_TREATMENTS: Partial<Record<Locale, FaceZoneTreatments[]>> = {
  "ko": [
    {
      "zoneId": "forehead",
      "treatments": [
        {
          "name": "보톡스",
          "reason": "이마와 미간에 생긴 표정 주름을 다룹니다",
          "href": "/antiaging/botox"
        }
      ]
    },
    {
      "zoneId": "eyes",
      "treatments": [
        {
          "name": "써마지 FLX 아이 225샷",
          "reason": "눈가 전용 팁으로 얇은 피부에 고주파를 전달합니다",
          "href": "/lifting/thermage"
        },
        {
          "name": "울쎄라피 프라임 1.5mm",
          "reason": "눈가와 입가처럼 섬세한 부위에 쓰는 깊이입니다",
          "href": "/lifting/ulthera"
        }
      ]
    },
    {
      "zoneId": "cheeks",
      "treatments": [
        {
          "name": "압토스 실리프팅",
          "reason": "실을 넣어 처진 조직을 당겨 올리는 방식입니다",
          "href": "/lifting/aptos"
        },
        {
          "name": "울쎄라피 프라임",
          "reason": "초음파로 피부 깊은 층에 열을 전달합니다",
          "href": "/lifting/ulthera"
        },
        {
          "name": "필러",
          "reason": "팔자주름과 앞광대 볼륨을 보완합니다",
          "href": "/antiaging/filler"
        }
      ]
    },
    {
      "zoneId": "jawline",
      "treatments": [
        {
          "name": "압토스 실리프팅",
          "reason": "실을 넣어 처진 조직을 당겨 올리는 방식입니다",
          "href": "/lifting/aptos"
        },
        {
          "name": "실리프팅",
          "reason": "가는 실을 여러 개 넣어 라인을 정리합니다",
          "href": "/lifting/thread"
        },
        {
          "name": "울쎄라피 프라임",
          "reason": "초음파로 피부 깊은 층에 열을 전달합니다",
          "href": "/lifting/ulthera"
        }
      ]
    },
    {
      "zoneId": "texture",
      "treatments": [
        {
          "name": "스킨부스터",
          "reason": "피부 자체의 수분과 탄력을 보충합니다",
          "href": "/antiaging/skinbooster"
        },
        {
          "name": "피부관리",
          "reason": "피부 상태에 맞춰 단계적으로 관리합니다",
          "href": "/antiaging/skincare"
        },
        {
          "name": "포텐자",
          "reason": "미세 바늘과 고주파를 함께 쓰는 장비입니다",
          "href": "/about/equipment"
        }
      ]
    }
  ]
};
