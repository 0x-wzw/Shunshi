"""
Logos: Mathematical and Astronomical Algorithms
"""

import math
import sys
from datetime import datetime, timedelta, timezone
from typing import Tuple, Dict, List, Optional
from dataclasses import dataclass

try:
    from skyfield.api import Loader, Topos
    SKYFIELD_AVAILABLE = True
except ImportError:
    SKYFIELD_AVAILABLE = False

from .aether import CelestialConstants, HeavenlyStems, EarthlyBranches

@dataclass
class FourPillars:
    year_pillar: Tuple
    month_pillar: Tuple
    day_pillar: Tuple
    hour_pillar: Tuple
    day_master: any
    
    def to_dict(self):
        return {
            "year": f"{self.year_pillar[0].character}{self.year_pillar[1].character}",
            "month": f"{self.month_pillar[0].character}{self.month_pillar[1].character}",
            "day": f"{self.day_pillar[0].character}{self.day_pillar[1].character}",
            "hour": f"{self.hour_pillar[0].character}{self.hour_pillar[1].character}",
            "day_master": f"{self.day_master.character} ({self.day_master.element.name})",
        }

class BaziCalculator:
    # ── Solar Term Date Table (节气日期表) ──
    # Approximate Gregorian month/day for 小寒 (Minor Cold, 285°) per year.
    # 小寒 determines whether Jan births are still in 子月 (子月 = 小寒 to 立春前).
    # Default: Jan 6. Precomputed offsets for known years.
    _XIAOHAN_OFFSET = {
        1980: 6, 1979: 6, 1978: 6, 1977: 5,
        # Default: Jan 6 for most years (occasional Jan 5)
    }
    # Approximate Gregorian month/day for 立春 (Start of Spring, 315°) per year.
    # 立春 determines Chinese year boundary.
    # Default: Feb 4. Precomputed offsets for known years.
    _LICHUN_OFFSET = {
        1980: 5, 1979: 4, 1978: 4, 1977: 4,
        # Default: Feb 4 for most years (occasional Feb 5)
    }

    def __init__(self):
        self.skyfield_available = SKYFIELD_AVAILABLE
        self._solar_calc = SolarTermCalculator()

    # ── Astronomical solar-term boundary (Meeus solar longitude, UTC+8) ──
    # Replaces the crude month-table approximation with real sun longitude:
    # a 节 boundary is the instant the sun reaches the term's ecliptic longitude.
    # Graceful: any failure falls back to the legacy fixed-date approximation.

    def _solar_longitude_deg(self, jd_utc: float) -> float:
        """Apparent geocentric solar ecliptic longitude (degrees) via Meeus (Astronomical Algorithms, ch. 25)."""
        T = (jd_utc - 2451545.0) / 36525.0
        L0 = (280.46646 + 36000.76983 * T + 0.0003032 * T * T) % 360
        M = math.radians((357.52911 + 35999.05029 * T - 0.0001537 * T * T) % 360)
        C = (
            (1.914602 - 0.004817 * T - 0.000014 * T * T) * math.sin(M)
            + (0.019993 - 0.000101 * T) * math.sin(2 * M)
            + 0.000289 * math.sin(3 * M)
        )
        true_long = L0 + C
        omega = math.radians(125.04 - 1934.136 * T)
        return (true_long - 0.00569 - 0.00478 * math.sin(omega)) % 360

    def _jd_of_term(self, year: int, term_longitude: float) -> Optional[float]:
        """JDE (UTC) when apparent solar longitude crosses term_longitude in `year`. None on failure.

        Anchors the initial guess at Jan 1 of `year` and steps FORWARD by the
        wrapped longitude gap, so Newton always converges to this year's
        crossing (never the previous/next year's nearest one).
        """
        try:
            jd0 = 2451545.0 + (year - 2000) * 365.2425 - 0.5  # ~Jan 1.0 of `year`
            gap = (term_longitude - self._solar_longitude_deg(jd0)) % 360.0
            jd = jd0 + gap / 0.98565  # deg per day near Earth
            for _ in range(60):
                diff = (term_longitude - self._solar_longitude_deg(jd) + 180) % 360 - 180
                jd += diff / 0.98565
                if abs(diff) < 1e-7:
                    break
            return jd
        except Exception:
            return None

    def _local_jd(self, year: int, month: int, day: int, hour_local: float) -> float:
        """Julian Day (UT) of a UTC+8 local civil datetime.

        The Fliegel & Van Flandern integer JDN corresponds to noon UT, so
        JD = JDN - 0.5 + (hour_local - 8) / 24.
        """
        a = (14 - month) // 12
        y = year + 4800 - a
        m = month + 12 * a - 3
        jdn = day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045
        return jdn - 0.5 + (hour_local - 8.0) / 24.0

    def _solar_lon_at(self, year: int, month: int, day: int, hour_local: float) -> float:
        """Apparent solar longitude at a UTC+8 local civil datetime."""
        return self._solar_longitude_deg(self._local_jd(year, month, day, hour_local))

    def _zodiac_month_from_longitude(self, solar_longitude: float) -> int:
        """Zodiac month (1=寅…12=丑) directly from the sun's ecliptic longitude.

        Each month occupies a 30° sector starting at its opening 中气:
        寅月 [315°,345°), 卯月 [345°,15°), 辰月 [15°,45°), … 丑月 [285°,315°).
        """
        return int(((solar_longitude - 315.0) % 360.0) // 30.0) + 1

    def _term_crossed(self, year: int, month: int, day: int, hour_local: int, term_longitude: float) -> Optional[bool]:
        """True if the given LOCAL (UTC+8) datetime is at/after the term instant. None on failure."""
        jde = self._jd_of_term(year, term_longitude)
        if jde is None:
            return None
        # JD -> Unix epoch seconds (JD 2440587.5 == 1970-01-01T00:00:00 UTC)
        term_epoch_s = (jde - 2440587.5) * 86400.0
        dt_epoch_s = datetime(year, month, day, hour_local, tzinfo=timezone(timedelta(hours=8))).timestamp()
        return dt_epoch_s >= term_epoch_s

    def _get_chinese_year(self, year: int, month: int, day: int, hour: int = 12) -> int:
        """Return the Chinese calendar year accounting for 立春 boundary.

        立春 never falls in January, so only January and pre-立春 February days
        belong to YEAR - 1. February is resolved by true solar longitude;
        falls back to the fixed-date table on failure.
        """
        if month >= 3:
            return year
        if month == 1:
            return year - 1
        try:
            return year if self._solar_lon_at(year, 2, day, hour) >= 315.0 else year - 1
        except Exception:
            lichun_day = self._LICHUN_OFFSET.get(year, 4)
            return year if day >= lichun_day else year - 1

    def _get_solar_month(self, year: int, month: int, day: int, hour: int = 12) -> int:
        """Return the Chinese zodiac month (1=寅) accounting for 节气 boundaries.

        Astronomical: the zodiac month is the 30° solar-longitude sector the
        sun currently occupies (寅月 opens at 立春 315°). Hour-accurate and free
        of year-anchoring edge cases. Falls back to the legacy month-table
        approximation on any failure.
        """
        # Legacy approximation (fallback path)
        xiaohan_day = self._XIAOHAN_OFFSET.get(year, 6)
        if month == 1 and day < xiaohan_day:
            legacy = 11  # 子月
        else:
            legacy = (month - 2) % 12 + 1  # Feb→1(寅), Jan→12(丑), etc.

        try:
            return self._zodiac_month_from_longitude(
                self._solar_lon_at(year, month, day, hour)
            )
        except Exception:
            return legacy

    def calculate(self, year: int, month: int, day: int, hour: int = 12):
        chinese_year = self._get_chinese_year(year, month, day, hour)
        zodiac_month = self._get_solar_month(year, month, day, hour)

        year_stem, year_branch = self._calculate_year_pillar(chinese_year)
        month_stem, month_branch = self._calculate_month_pillar_from_zodiac(
            chinese_year, zodiac_month
        )
        day_stem, day_branch = self._calculate_day_pillar(year, month, day, hour)
        hour_stem, hour_branch = self._calculate_hour_pillar(day_stem, hour)

        return FourPillars(
            year_pillar=(year_stem, year_branch),
            month_pillar=(month_stem, month_branch),
            day_pillar=(day_stem, day_branch),
            hour_pillar=(hour_stem, hour_branch),
            day_master=day_stem
        )

    def _calculate_year_pillar(self, year: int):
        stem_idx = (year - 4) % 10
        branch_idx = (year - 4) % 12
        return (
            CelestialConstants.HEAVENLY_STEMS[stem_idx],
            CelestialConstants.EARTHLY_BRANCHES[branch_idx]
        )

    def _calculate_month_pillar_from_zodiac(
        self, year: int, zodiac_month: int
    ):
        """Calculate month pillar from Chinese year and zodiac month (1=寅...12=丑)."""
        branch_idx = (zodiac_month + 1) % 12
        year_stem_idx = (year - 4) % 10
        # 五虎遁 month stem base (寅月 stem for each year stem type)
        month_stem_base = {0: 2, 1: 4, 2: 6, 3: 8, 4: 0}
        stem_idx = (
            month_stem_base.get(year_stem_idx % 5, 0) + zodiac_month - 1
        ) % 10
        return (
            CelestialConstants.HEAVENLY_STEMS[stem_idx],
            CelestialConstants.EARTHLY_BRANCHES[branch_idx]
        )

    def _calculate_month_pillar(self, year: int, month: int):
        """DEPRECATED: use calculate() which auto-resolves zodiac month via 节气."""
        zodiac_month = self._get_solar_month(year, month, 1)
        return self._calculate_month_pillar_from_zodiac(year, zodiac_month)
    
    def _calculate_day_pillar(self, year: int, month: int, day: int, hour: int = None):
        """
        Calculate day pillar using the standard Gregorian JDN formula.
        Formula: dayIndex = (JDN - 11) % 60, where index 0 = 甲子 (Jia Zi).

        This is the most reliable method — derived from the known mapping 
        JDN 0 → 壬子 (index 49), so offset = (0 - 49) % 60 = 11.
        Equivalently: (JDN + 49) % 60 since -11 ≡ 49 (mod 60).

        Reference: Fliegel & Van Flandern algorithm for Gregorian JDN.
        """
        a = (14 - month) // 12
        y = year + 4800 - a
        m = month + 12 * a - 3
        jdn = day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045

        # 晚子时 convention (matching mainstream almanacs e.g. cnlunar): the day
        # pillar rolls over at 23:00 LOCAL, not midnight. 23:00-23:59 belongs to
        # the NEXT day's pillar (still the same 120-minute 子 branch).
        if hour is not None and hour >= 23:
            jdn += 1

        day_offset = (jdn - 11) % 60
        return (
            CelestialConstants.HEAVENLY_STEMS[day_offset % 10],
            CelestialConstants.EARTHLY_BRANCHES[day_offset % 12]
        )
    
    def _calculate_hour_pillar(self, day_stem, hour: int):
        branch_idx = (hour + 1) // 2 % 12
        hour_stem_start = {0: 0, 1: 2, 2: 4, 3: 6, 4: 8, 5: 0, 6: 2, 7: 4, 8: 6, 9: 8}
        start_idx = hour_stem_start.get(day_stem.index, 0)
        hour_stem_idx = (start_idx + branch_idx) % 10
        return (
            CelestialConstants.HEAVENLY_STEMS[hour_stem_idx],
            CelestialConstants.EARTHLY_BRANCHES[branch_idx]
        )

class SolarTermCalculator:
    """
    24 Solar Terms (二十四节气) calculations using astronomical algorithms.
    Solar terms are based on ecliptic longitude of the sun, not dates.
    """
    # Ecliptic longitudes for the 24 solar terms (starting from Start of Spring)
    # Each major term is 15° apart, minor terms are in between
    SOLAR_LONGITUDES = [
        315,  # Start of Spring (立春) - index 0, around Feb 4
        330,  # Rain Water (雨水)
        345,  # Awakening of Insects (惊蛰)
        0,    # Spring Equinox (春分) - 0° = 360°
        15,   # Clear and Bright (清明)
        30,   # Grain Rain (谷雨)
        45,   # Start of Summer (立夏)
        60,   # Grain Full (小满)
        75,   # Grain in Ear (芒种)
        90,   # Summer Solstice (夏至)
        105,  # Minor Heat (小暑)
        120,  # Major Heat (大暑)
        135,  # Start of Autumn (立秋)
        150,  # Limit of Heat (处暑)
        165,  # White Dew (白露)
        180,  # Autumn Equinox (秋分)
        195,  # Cold Dew (寒露)
        210,  # Frost Descent (霜降)
        225,  # Start of Winter (立冬)
        240,  # Minor Snow (小雪)
        255,  # Major Snow (大雪)
        270,  # Winter Solstice (冬至)
        285,  # Minor Cold (小寒)
        300,  # Major Cold (大寒)
    ]
    
    # Zodiac month mapping (simplified - actual boundaries vary by year)
    ZODIAC_MONTHS = {
        0: (2, 4),   # Tiger: starts at Start of Spring
        1: (3, 5),   # Rabbit: starts around Mar 5
        2: (4, 5),   # Dragon: starts around Apr 5
        3: (5, 6),   # Snake: starts around May 5
        4: (6, 7),   # Horse: starts around Jun 6
        5: (7, 8),   # Goat: starts around Jul 7
        6: (8, 10),  # Monkey: starts around Aug 7
        7: (9, 11),  # Rooster: starts around Sep 7
        8: (10, 11), # Dog: starts around Oct 8
        9: (11, 11), # Pig: starts around Nov 7
        10: (12, 1), # Rat: starts around Dec 7
        11: (1, 2),  # Ox: starts around Jan 6
    }
    
    def get_current_solar_term(self, dt):
        """
        Get current solar term based on sun's ecliptic longitude.
        Solar terms are 15° apart, starting at 315° (Start of Spring).
        """
        # Calculate approximate solar longitude
        # Formula: longitude = (280.460 + 0.9856474 * n) % 360 where n is days from J2000.0
        # Simplified: longitude ≈ (DOY * 0.9856) offset to align with solar terms
        doy = dt.timetuple().tm_yday
        
        # More accurate approximation: longitude on Jan 1 is about 280°
        # Major Cold (大寒) is at 300°, around Jan 20
        # So we need to find which term the current longitude falls into
        
        # Calculate solar longitude (simplified Meeus algorithm)
        n = doy - 1  # Day number from start of year (0-indexed)
        solar_long = (280.460 + 0.9856474 * n) % 360
        
        # Convert to term index: each term is 15°
        # Start of Spring (立春) is at 315°
        # Index 0 is Major Cold at 300°
        # Index 1 is Start of Spring at 315°
        # etc.
        
        # Find which term we're past
        term_index = 0
        for i, long in enumerate(self.SOLAR_LONGITUDES):
            if solar_long < long:
                term_index = i - 1
                break
        else:
            term_index = len(self.SOLAR_LONGITUDES) - 1
            
        # Handle wraparound
        if term_index < 0:
            term_index = len(self.SOLAR_LONGITUDES) - 1
            
        return CelestialConstants.SOLAR_TERMS[term_index], term_index
    
    def get_zodiac_month(self, dt):
        """
        Get current Chinese zodiac month (animal) from solar term.
        """
        term_idx = self.get_current_solar_term(dt)[1]
        # Map term index to branch (simplified)
        branch_idx = term_idx // 2
        return CelestialConstants.EARTHLY_BRANCHES[branch_idx]

class PlanetaryEphemeris:
    """
    Planetary ephemeris calculations using Skyfield.
    Downloads DE440 ephemeris data from NASA JPL for modern precision.
    """
    def __init__(self):
        self.ts = None
        self.planets = None
        self.eph = None
        self._init_skyfield()
    
    def _init_skyfield(self):
        """Initialize Skyfield with DE440 ephemeris."""
        try:
            from skyfield.api import Loader
            load = Loader('/tmp/skyfield_data')
            self.eph = load('de440.bsp')  # Modern JPL ephemeris (2020-2050)
            self.ts = load.timescale()
            self.planets = {
                'sun': self.eph['sun'],
                'moon': self.eph['moon'],
                'mercury': self.eph['mercury'],
                'venus': self.eph['venus'],
                'mars': self.eph['mars barycenter'],
                'jupiter': self.eph['jupiter barycenter'],
                'saturn': self.eph['saturn barycenter'],
            }
        except Exception as e:
            self.planets = None
            print(f"Skyfield initialization error: {e}", file=sys.stderr)
    
    def get_planet_positions(self, dt):
        """Get ecliptic longitudes for all planets."""
        if self.planets is None:
            return {"status": "Skyfield not initialized"}
        
        from skyfield.api import Topos
        earth = self.eph['earth']
        t = self.ts.utc(dt.year, dt.month, dt.day, dt.hour, dt.minute)
        
        positions = {}
        for name, planet in self.planets.items():
            try:
                astrometric = earth.at(t).observe(planet)
                app = astrometric.apparent()
                lat, lon, dist = app.ecliptic_latlon(epoch=None)
                positions[name] = {
                    'longitude': lon.degrees,
                    'latitude': lat.degrees,
                    'distance_au': dist.au,
                }
            except Exception as e:
                positions[name] = {'error': str(e)}
        
        return {"timestamp": dt.isoformat(), "positions": positions}
    
    def get_lunar_phase(self, dt):
        """Calculate lunar phase and related data."""
        if self.eph is None:
            return {"phase": "Skyfield not available"}
        
        try:
            from skyfield import almanac
            t = self.ts.utc(dt.year, dt.month, dt.day, dt.hour, dt.minute)
            phase, phase_details = almanac.moon_phases(self.eph).at(t)
            
            # Calculate phase percentage (0-100%)
            earth = self.eph['earth']
            moon = self.eph['moon']
            sun = self.eph['sun']
            
            # Get ecliptic longitudes
            moon_lon = earth.at(t).observe(moon).apparent().ecliptic_latlon(epoch=None)[1].degrees
            sun_lon = earth.at(t).observe(sun).apparent().ecliptic_latlon(epoch=None)[1].degrees
            
            # Phase angle (0 = new moon, 180 = full moon)
            phase_angle = (moon_lon - sun_lon) % 360
            
            return {
                "phase_name": self._phase_name(phase_angle),
                "phase_angle": round(phase_angle, 2),
                "illumination_percent": round(50 * (1 + math.cos(math.radians(phase_angle))), 1),
                "is_new_moon": phase_angle < 10 or phase_angle > 350,
                "is_full_moon": abs(phase_angle - 180) < 10,
            }
        except Exception as e:
            return {"error": str(e)}
    
    def _phase_name(self, angle):
        """Return phase name based on angle."""
        if angle < 22.5: return "New Moon"
        elif angle < 67.5: return "Waxing Crescent"
        elif angle < 112.5: return "First Quarter"
        elif angle < 157.5: return "Waxing Gibbous"
        elif angle < 202.5: return "Full Moon"
        elif angle < 247.5: return "Waning Gibbous"
        elif angle < 292.5: return "Last Quarter"
        elif angle < 337.5: return "Waning Crescent"
        return "New Moon"

class LunarCalculator:
    def __init__(self):
        pass
    
    def get_lunar_date(self, gregorian_date: datetime):
        return {"day": 1, "phase_percent": 50}
