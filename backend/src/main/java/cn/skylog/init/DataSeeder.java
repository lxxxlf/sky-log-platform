package cn.skylog.init;

import cn.skylog.entity.ShootingPoint;
import cn.skylog.entity.SkyRecord;
import cn.skylog.entity.SkyTag;
import cn.skylog.entity.SysUser;
import cn.skylog.entity.KnowledgeArticle;
import cn.skylog.mapper.KnowledgeArticleMapper;
import cn.skylog.mapper.ShootingPointMapper;
import cn.skylog.mapper.SkyRecordMapper;
import cn.skylog.mapper.SkyTagMapper;
import cn.skylog.mapper.SysUserMapper;
import cn.skylog.util.SunsetScoreCalculator;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.ApplicationArguments;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.core.io.ClassPathResource;

import java.io.InputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * 演示数据生成器
 *
 * <p>只在数据库为空时执行。生成近一年的天空记录，
 * 让图表、时间轴、热力图都有数据可看。</p>
 *
 * <p>可通过 {@code -Dsky.demo=false} 关闭。</p>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements ApplicationRunner {

    private final SysUserMapper userMapper;
    private final SkyRecordMapper recordMapper;
    private final SkyTagMapper tagMapper;
    private final ShootingPointMapper pointMapper;
    private final KnowledgeArticleMapper articleMapper;
    private final ObjectMapper objectMapper;

    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final Random random = new Random(20261010);
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    private record City(String name, double lat, double lon) { }

    private static final List<City> CITIES = List.of(
            new City("北京", 39.9042, 116.4074),
            new City("上海", 31.2304, 121.4737),
            new City("杭州", 30.2741, 120.1551),
            new City("成都", 30.5728, 104.0668),
            new City("广州", 23.1291, 113.2644),
            new City("西安", 34.3416, 108.9398),
            new City("武汉", 30.5928, 114.3055),
            new City("青岛", 36.0671, 120.3826),
            new City("昆明", 25.0389, 102.7183),
            new City("厦门", 24.4798, 118.0894)
    );

    private static final String[] TITLES = {
            "晚霞烧透了半边天", "今天的云像棉花糖", "火烧云预警", "蓝调时刻的城市上空",
            "层积云压得很低", "夕阳穿过云隙", "清晨的卷云", "银河流过天顶",
            "雨后的彩虹", "暮色四合", "云海翻涌", "日落前十分钟的天空",
            "整片天都被染成粉色", "高积云排成整齐的鱼鳞", "秋日高远的天空", "暴雨前的铅灰色天空"
    };

    private static final String[] TAGS = {
            "晚霞", "朝霞", "火烧云", "层积云", "积云", "卷云", "星空", "彩虹", "蓝调时刻", "云海"
    };

    @Override
    public void run(ApplicationArguments args) {
        // 演示数据开关：JVM 系统属性 -Dsky.demo=false 优先，
        // 其次环境变量 SKY_DEMO=false（Render 等平台只能设环境变量，设不了 JVM 属性）
        String demoFlag = System.getProperty("sky.demo",
                System.getenv().getOrDefault("SKY_DEMO", "true"));
        if (Boolean.parseBoolean(demoFlag)) {
            seedIfEmpty();
        } else {
            log.info("sky.demo 已关闭，跳过演示数据生成");
        }
    }

    private void seedIfEmpty() {
        Long userCount = userMapper.selectCount(null);
        Long recordCount = recordMapper.selectCount(null);

        SysUser demo;
        if (userCount == 0) {
            demo = createUser("admin", "admin123", "管理员", "ADMIN");
            createUser("demo", "demo123", "天空爱好者", "USER");
            log.info("已创建演示账号 admin/admin123");
        } else {
            demo = userMapper.selectOne(Wrappers.<SysUser>lambdaQuery()
                    .eq(SysUser::getUsername, "admin"));
            if (demo == null) return;
        }

        if (recordCount != null && recordCount > 0) {
            log.info("数据库已有 {} 条记录，跳过演示数据生成", recordCount);
            return;
        }

        seedTags();
        seedArticles();
        Map<String, Long> cityPointId = seedPoints(demo.getId());
        int created = generateRecords(demo.getId(), 168, cityPointId);
        log.info("演示数据生成完成：10 个拍摄点 + {} 条天空记录", created);
    }


    private static final String[][] ARTICLES = {
            {"云层分类", "看懂天空的分层结构", "卷云、卷层云、卷积云、高积云、高层云……云不是一团棉花，而是分好几层的。分清层次，就理解了晚霞为什么会有层次感。",
             "天空的云按高度分为低云（云底 2000m 以下）、中云（2000~6000m）、高云（6000m 以上）三层。\n\n**低云**由对流和抬升形成，主要是积云、层积云、碎积云。晚霞要靠太阳穿透云层才能显现，低云太厚会把光挡死，所以出片要「低云少」。\n\n**中云**是晚霞的主角。卷层云、卷积云透光性好，日落的橙红光能穿透后再散射，把云染成火烧云。太阳落到地平线以下 5~15° 时，中云的染色最明显。\n\n**高云**由冰晶组成，位置高、遮挡少，负责把霞光铺成大面积的渐变幕布，常出现「天被烧成两半」的壮阔景象。\n\n所以出片的核心口诀是：**低云要少、中云要多、高云随缘**。"},
            {"晚霞成因", "为什么晚霞是红色的", "太阳光穿过大气层时，短波蓝光被散射掉，只剩下长波红橙光——这既是晚霞变红的原因，也是天为什么是蓝的同一件事。",
             "瑞利散射（Rayleigh Scattering）解释了这件事。\n\n阳光包含七种颜色，波长越长越不容易被空气分子散射。蓝光波长短，被散射得最厉害；红光波长长，基本直射到地面。\n\n**白天**：我们抬头看到的天空是蓝色，因为蓝光被散射到各个方向。\n\n**日落时**：阳光要斜穿过更厚的大气层，路径长度增加约 38 倍，蓝光在路上被散射光了，到达眼睛的主要是红光和橙光。\n\n所以晚霞的颜色强度取决于：\n- 路径长度（日落时角度越低越红）\n- 空气中的气溶胶与水汽含量（霾和湿度会加深红色，但也可能让云层变脏）\n- 云的高度（越高，被散射的路径越长，颜色越偏红）\n\n这也是为什么高空的卷云晚霞比低空的晚霞更红、更艳。"},
            {"拍摄参数", "拍晚霞的相机设置", "曝光对准高光压一档，光圈收到 f/8~f/11，让整片天空的锐度保持一致。",
             "**基础设置**\n\n- 光圈：f/8 ~ f/11，保证整片天空景深一致\n- ISO：100 ~ 400，日落后光线变暗，宁可延长快门也不要拉高 ISO\n- 白平衡：5000~6500K，偏暖更出味；或者直接用「日落」预设\n- 构图：三分法，把地平线放在下三分线\n\n**曝光是重点**\n\n天空是巨大的动态范围场景。直接对着亮处测光会导致天空过曝发白，对着暗处测光又会让霞光失去层次。\n\n推荐做法：\n1. 点测最亮的高光区域（太阳附近的云）\n2. 曝光补偿 -1 ~ -1.5 EV\n3. 开包围曝光（-2 / 0 / +2）后期合成，这是最稳的做法\n\n**防溢出**\n\n对着太阳方向拍时，务必用遮光罩，或者用手挡住太阳让它刚好在取景框外。直射阳光进入镜头会产生光斑，直接毁掉整张照片。"},
            {"出片时机", "什么时候值得出门等霞", "日落前40 分钟到日落后 20 分钟，这 60 分钟的窗口决定了你今晚值不值得扛着机器出门。",
             "**时间窗口**\n\n晚霞的黄金拍摄窗口是：**日落前 40 分钟到日落后 20 分钟**。\n\n日落前 20~40 分钟：太阳还在地平线以上，光线强烈，云底开始被染色，是色彩最饱和的阶段。\n\n日落瞬间：云顶被点亮而云底还暗，对比最强。\n\n日落后 0~20 分钟：所谓「蓝调时刻」，天空呈深蓝紫色，与地面暖黄的灯光形成冷暖对比。\n\n**判断依据**\n\n不要只看天气 App 的「晴/阴」，要看**云量与云型**：\n- 低云 < 20%，中高云 30~60%：出片概率最高\n- 低云 > 80%：基本看不到晚霞\n- 完全无云：能出，但天空会显得平淡，缺少层次\n\n本平台的「晚霞出片指数」正是按这个逻辑加权计算的，权重为：云结构 45%、降水 25%、风速 15%、能见度 15%。可以直接看指数排名来安排拍摄计划。"},
            {"器材选择", "手机能不能拍好晚霞", "能。手机在晚霞场景下的表现甚至优于很多入门单反——因为它有 HDR 堆栈和计算摄影。",
             "**手机的优势**\n\n现代手机的夜景模式会做多帧堆栈合成，在弱光下反而能保住天空的渐变，这是很多相机的短板。而且手机可以直接拍 RAW（iPhone Pro 除外需要第三方 App），后期空间大。\n\n**手机设置建议**\n\n1. 曝光：对准霞光最亮处点一下屏幕，让曝光锁定（长按出现「AE/AF 锁定」）\n2. 开启「夜景模式」，但要稳住 3 秒以上\n3. 曝光补偿往下调 0.3~0.7 档保住高光\n4. 拍 RAW 格式，后期把白平衡往暖里拉\n\n**别忘了竖构图**\n\n很多手机用户习惯横拍，但晚霞的层次感是纵向展开的——从地平线到天顶。竖构图能更好地表现霞光的纵深。\n\n**长焦的价值**\n\n如果想拍出「压缩感」，把不同高度的多层云压成一片，用 2~3 倍焦段比广角更有味道。"},
            {"后期处理", "晚霞后期调色思路", "先定曝光，再拉色温，最后才是加饱和度——顺序错了怎么调都脏。",
             "**第一步：校正曝光**\n\n先把高光拉回来（亮部减光），让天空的云层纹理显现出来。如果这一步没做，后面所有调色都是在脏数据上操作。\n\n**第二步：白平衡**\n\n往暖方向拉 300~600K，但要小心：如果原本霞光就偏红，再拉会变成廉价的「西红柿」。\n\n**第三步：分区调整**\n\n- 高光：偏橙/品红（晚霞的经典色）\n- 中间调：保持中性，不要发黄\n- 阴影：偏青蓝（制造冷暖对比）\n\n**第四步：适度加饱和**\n\n只加局部饱和度，加的是天空不是全图。全图加饱和会让绿色植被变得很假。\n\n**第五步：收点**\n\n给最亮的地方加一个极小的高光晕（glow），能增加「现场感」，但要克制。"},
            {"地理因素", "海边、山地与城市", "不同拍摄地的晚霞表现完全不同，选对地点比选对器材更重要。",
             "**海边**\n\n海平面低，视线开阔，日落光线穿过的大气路径最长，晚霞最红。海上日出也是同理。缺点是风大，三脚架要压重。\n\n**城市**\n\n建筑遮挡地平线，需要提前计算太阳方位角，找到楼缝或高架桥下的「天空窗口」。城市灯光在蓝调时刻是加分项，能形成暖黄灯光 + 深蓝天空的冷暖对比。\n\n**山地与高原**\n\n海拔每升高 300 米，大气厚度减少约 3%，霞光更纯净、饱和度更高。高原看到的是「接近日落的云顶」，颜色层次与平原完全不同。\n\n**注意**：具体日出日落方位与时间随季节、纬度变化，建议用本平台的「晚霞预测」功能，输入城市或经纬度即可查到当日及未来 7 天的日落时间和出片指数。"},
            {"器材保养", "在户外如何保护相机", "温差、湿度、沙尘是摄影器材的三大敌人，尤其在从寒冷的室外直接进到温暖室内的那一刻。",
             "**结露**\n\n这是最容易毁掉相机的场景。从冷环境进入暖环境时，空气中的水汽会在镜头和机身上凝结。\n\n应对方法：\n- 提前把相机装进密封袋里，让它在袋内缓慢回温（至少 20 分钟）\n- 备一包干燥剂放包里\n- 不要在温差大时频繁进出室内\n\n**沙尘与湿度**\n\n风大的拍摄点（如海边、高原），换镜头是最容易进沙的时刻。\n\n- 有条件用「换镜不进气」的方式：先转下镜头，机身侧朝下再换\n- 备一支气吹，比任何刷子都管用\n- 潮湿地区放干燥剂，相机长期不用要定期开机\n\n**温差**\n\n冬季从室外回到室内，镜片温度骤变，除了结露，机械部件（快门、对焦环）也会因凝水而卡滞。电池也要注意，锂电池在低温下容量会骤降，冬季拍摄要备备用电池，放在贴身口袋里保温。"}
    };

    private void seedArticles() {
        if (articleMapper.selectCount(null) > 0) return;
        int sort = 1;
        for (String[] a : ARTICLES) {
            KnowledgeArticle art = new KnowledgeArticle();
            art.setCategory(a[0]);
            art.setTitle(a[1]);
            art.setSummary(a[2]);
            art.setContent(a[3]);
            art.setViewCount(120 + sort * 37);
            art.setSortNo(sort++);
            art.setStatus(1);
            articleMapper.insert(art);
        }
        log.info("已生成 {} 篇知识库文章", ARTICLES.length);
    }

    /** 为每个城市建一个默认拍摄点，让「我的拍摄点」页首屏不为空 */
    private Map<String, Long> seedPoints(Long userId) {
        Map<String, Long> cityPointId = new HashMap<>();
        int idx = 0;
        for (City city : CITIES) {
            ShootingPoint p = new ShootingPoint();
            p.setUserId(userId);
            p.setName(city.name() + "·城市天际线");
            p.setCityName(city.name());
            p.setProvince(city.name());
            p.setLatitude(BigDecimal.valueOf(city.lat()).setScale(6, RoundingMode.HALF_UP));
            p.setLongitude(BigDecimal.valueOf(city.lon()).setScale(6, RoundingMode.HALF_UP));
            p.setCoordSystem("GCJ02");
            p.setAddress(city.name() + "市中心");
            p.setIsDefault(idx == 0 ? 1 : 0);
            pointMapper.insert(p);
            cityPointId.put(city.name(), p.getId());
            idx++;
        }
        return cityPointId;
    }

    private SysUser createUser(String username, String password, String nickname, String role) {
        SysUser user = new SysUser();
        user.setUsername(username);
        user.setPassword(encoder.encode(password));
        user.setNickname(nickname);
        user.setRole(role);
        user.setStatus(1);
        user.setBio(role.equals("ADMIN") ? "课程设计项目管理员" : "爱拍天空的摄影爱好者");
        userMapper.insert(user);
        return user;
    }

    private void seedTags() {
        for (String name : TAGS) {
            if (tagMapper.selectCount(Wrappers.<SkyTag>lambdaQuery().eq(SkyTag::getName, name)) == 0) {
                SkyTag tag = new SkyTag();
                tag.setName(name);
                tag.setColor("#16a34a");
                tagMapper.insert(tag);
            }
        }
    }

    /**
     * 生成天空记录：优先使用 T02 产出的真实气象演示数据（classpath:seed/demo-records.json），
     * 该文件由 Open-Meteo 历史归档确定性生成，气象字段全部可反查。
     * 读取失败（文件缺失/损坏）时回退到旧的确定性随机逻辑，保证任何环境都能启动。
     *
     * @return 实际写入的记录条数
     */
    private int generateRecords(Long userId, int count, Map<String, Long> cityPointId) {
        try {
            ClassPathResource res = new ClassPathResource("seed/demo-records.json");
            if (res.exists()) {
                try (InputStream in = res.getInputStream()) {
                    JsonNode root = objectMapper.readTree(in);
                    JsonNode arr = root.get("records");
                    if (arr != null && arr.isArray() && arr.size() > 0) {
                        int n = 0;
                        for (JsonNode j : arr) {
                            SkyRecord r = new SkyRecord();
                            r.setUserId(userId);
                            r.setTitle(j.path("title").asText());
                            r.setDescription(j.path("description").asText());
                            r.setImageUrl(j.path("imageUrl").asText());
                            String st = j.path("shootTime").asText();
                            r.setShootTime(LocalDateTime.parse(st, DT_FMT));
                            String city = j.path("cityName").asText();
                            r.setCityName(city);
                            // 拍摄点用演示数据自带的序号取模，保证落在已建的 10 个点内
                            Long pointId = cityPointId.get(city);
                            r.setPointId(pointId != null ? pointId : cityPointId.values().iterator().next());
                            r.setLatitude(dec(j, "latitude"));
                            r.setLongitude(dec(j, "longitude"));
                            r.setCoordSystem("GCJ02");
                            r.setTemperature(dec(j, "temperature"));
                            r.setHumidity(dec(j, "humidity"));
                            r.setCloudCover(dec(j, "cloudCover"));
                            r.setCloudLow(dec(j, "cloudLow"));
                            r.setCloudMid(dec(j, "cloudMid"));
                            r.setCloudHigh(dec(j, "cloudHigh"));
                            r.setWindSpeed(dec(j, "windSpeed"));
                            r.setWindDirection(dec(j, "windDirection"));
                            r.setVisibility(dec(j, "visibility"));
                            r.setPrecipitation(dec(j, "precipitation"));
                            String sr = j.path("sunrise").asText(null);
                            String ss = j.path("sunset").asText(null);
                            if (sr != null) r.setSunrise(LocalDateTime.parse(sr, DT_FMT));
                            if (ss != null) r.setSunset(LocalDateTime.parse(ss, DT_FMT));
                            r.setWeatherDesc(j.path("weatherDesc").asText());
                            r.setSunsetScore(dec(j, "sunsetScore"));
                            r.setFetchStatus("SUCCESS");
                            r.setVisibilityScope(j.path("visibilityScope").asText("PUBLIC"));
                            r.setFeatured(j.path("featured").asInt(0));
                            r.setLikeCount(j.path("likeCount").asInt(0));
                            r.setViewCount(j.path("viewCount").asInt(0));
                            recordMapper.insert(r);
                            n++;
                        }
                        log.info("已从 seed/demo-records.json 写入 {} 条真实气象演示记录", n);
                        return n;
                    }
                }
            }
        } catch (Exception e) {
            log.warn("读取真实气象演示数据失败，回退到内置生成逻辑：{}", e.getMessage());
        }
        return generateRecordsFallback(userId, count, cityPointId);
    }

    /** 从 JSON 节点读取 BigDecimal，缺失或非法时返回 null */
    private BigDecimal dec(JsonNode j, String field) {
        JsonNode v = j.get(field);
        if (v == null || v.isNull() || v.asText().isEmpty()) return null;
        try {
            return new BigDecimal(v.asText()).setScale(2, RoundingMode.HALF_UP);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /** 旧的确定性随机逻辑，仅在真实气象数据文件不可用时兜底 */
    private int generateRecordsFallback(Long userId, int count, Map<String, Long> cityPointId) {
        LocalDateTime end = LocalDateTime.of(2026, 9, 30, 12, 0);

        for (int i = 0; i < count; i++) {
            int daysAgo = random.nextInt(365);
            City city = CITIES.get(random.nextInt(CITIES.size()));

            LocalDateTime shootTime = end.minusDays(daysAgo)
                    .withHour(17 + random.nextInt(3))
                    .withMinute(random.nextInt(60))
                    .withSecond(0)
                    .withNano(0);

            double cloudCover = random.nextInt(101);
            double cloudLow = Math.round(cloudCover * random.nextDouble() * 0.4);
            double cloudMid = Math.round((cloudCover - cloudLow) * (0.4 + random.nextDouble() * 0.3));
            double cloudHigh = cloudCover - cloudLow - cloudMid;
            double precipitation = random.nextInt(100) > 85 ? random.nextInt(30) / 10.0 : 0;
            double windSpeed = Math.round(random.nextInt(260) / 10.0 * 10) / 10.0;
            double visibility = 3000 + random.nextInt(22000);
            double temperature = Math.round((-8 + random.nextDouble() * 36) * 10) / 10.0;
            double humidity = 20 + random.nextInt(75);

            SkyRecord r = new SkyRecord();
            r.setUserId(userId);
            r.setTitle(TITLES[random.nextInt(TITLES.length)]);
            r.setDescription("光圈 f/8，快门 1/60，ISO 100。拍摄于" + city.name() + "。");
            // 演示数据使用占位图，真实数据由上传后的 /uploads/ 提供
            r.setShootTime(shootTime);
            r.setCityName(city.name());
            r.setPointId(cityPointId.get(city.name()));
            r.setLatitude(BigDecimal.valueOf(round(city.lat() + (random.nextDouble() - 0.5) * 0.3, 6)));
            r.setLongitude(BigDecimal.valueOf(round(city.lon() + (random.nextDouble() - 0.5) * 0.3, 6)));
            r.setCoordSystem("GCJ02");

            r.setTemperature(bd(temperature));
            r.setHumidity(bd(humidity));
            r.setCloudCover(bd(cloudCover));
            r.setCloudLow(bd(cloudLow));
            r.setCloudMid(bd(cloudMid));
            r.setCloudHigh(bd(cloudHigh));
            r.setWindSpeed(bd(windSpeed));
            r.setWindDirection(bd(random.nextInt(360)));
            r.setVisibility(bd(visibility));
            r.setPrecipitation(bd(precipitation));

            r.setSunrise(shootTime.minusHours(7).withMinute(random.nextInt(30)).withSecond(0).withNano(0));
            r.setSunset(shootTime.plusHours(1).withMinute(random.nextInt(20)).withSecond(0).withNano(0));
            r.setWeatherDesc(SunsetScoreCalculator.weatherDesc(cloudCover, precipitation));

            SunsetScoreCalculator.ScoreResult score = SunsetScoreCalculator.calculate(
                    cloudLow, cloudMid, cloudHigh, precipitation, windSpeed, visibility);
            r.setSunsetScore(BigDecimal.valueOf(score.getScore()));

            // 演示数据没有真实照片，存一个占位路径；
            // 前端 utils/cover.js 会识别 /demo/ 前缀并按出片指数生成渐变天空图，
            // 这样不必往数据库塞内联 SVG，省掉列表接口的图片带宽开销。
            r.setImageUrl("/demo/sky-" + (random.nextInt(12) + 1) + ".svg");

            r.setFetchStatus("SUCCESS");
            r.setVisibilityScope(random.nextInt(100) > 15 ? "PUBLIC" : "PRIVATE");
            r.setFeatured(random.nextInt(100) > 88 ? 1 : 0);
            r.setLikeCount(random.nextInt(60));
            r.setViewCount(40 + random.nextInt(900));

            recordMapper.insert(r);
        }
        return count;
    }

    private double round(double v, int scale) {
        BigDecimal bd = BigDecimal.valueOf(v).setScale(scale, RoundingMode.HALF_UP);
        return bd.doubleValue();
    }

    private BigDecimal bd(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP);
    }
}
